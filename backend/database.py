from __future__ import annotations

import logging
import os
import threading
from copy import deepcopy
from typing import Any

from pymongo import DESCENDING, MongoClient
from pymongo.collection import Collection

logger = logging.getLogger(__name__)


class DocumentStore:
    """Persistence layer supporting MongoDB with automatic in-memory fallback."""

    def __init__(self, mongo_uri: str | None = None) -> None:
        self._lock = threading.Lock()
        self._memory_records: dict[str, dict[str, Any]] = {}
        self._client: MongoClient | None = None
        self._collection: Collection | None = None
        self.mode: str = "in-memory"

        uri = (mongo_uri if mongo_uri is not None else os.getenv("MONGO_URI", "")).strip()
        if uri:
            try:
                client = MongoClient(uri, serverSelectionTimeoutMS=3000)
                client.admin.command("ping")
                db = client.get_database("t3_documents")
                collection = db.get_collection("insights")
                collection.create_index([("created_at", DESCENDING)])
                collection.create_index("id", unique=True)
                self._client = client
                self._collection = collection
                self.mode = "mongodb"
                logger.info("Connected to MongoDB for document persistence.")
            except Exception as exc:
                logger.warning(
                    "MongoDB unavailable (%s); falling back to in-memory store.", exc
                )

    def save(self, record: dict[str, Any]) -> dict[str, Any]:
        """Persist a document insight record and return a JSON-safe copy."""
        clean_record = deepcopy(record)
        if self._collection is not None:
            to_insert = deepcopy(clean_record)
            self._collection.insert_one(to_insert)
            return clean_record

        with self._lock:
            self._memory_records[clean_record["id"]] = clean_record
        return deepcopy(clean_record)

    def list_all(self, limit: int = 50) -> list[dict[str, Any]]:
        """List stored document insight records ordered newest-first."""
        if self._collection is not None:
            cursor = (
                self._collection.find({}, {"_id": 0})
                .sort("created_at", DESCENDING)
                .limit(limit)
            )
            return list(cursor)

        with self._lock:
            records = sorted(
                self._memory_records.values(),
                key=lambda item: item.get("created_at", ""),
                reverse=True,
            )
            return deepcopy(records[:limit])

    def get(self, doc_id: str) -> dict[str, Any] | None:
        """Retrieve a single stored record by ID, or None if not found."""
        if self._collection is not None:
            return self._collection.find_one({"id": doc_id}, {"_id": 0})

        with self._lock:
            record = self._memory_records.get(doc_id)
            return deepcopy(record) if record is not None else None
