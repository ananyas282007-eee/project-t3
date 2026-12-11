# Acme Cloud Corp — Q3 2026 Financial & Operational Performance Report

## Executive Overview
Acme Cloud Corp closed Q3 2026 with strong enterprise expansion across North America and EMEA, driven by adoption of the NovaPay billing engine and enterprise security tier. Total Annual Recurring Revenue (ARR) reached $48.6 million, representing 34.2% year-over-year growth, while gross margin improved to 78.4%. Management remains focused on completing the SOC 2 Type II recertification and mitigating cloud infrastructure cost spikes ahead of Q4 peak traffic.

## Key Financial Metrics
| Metric | Q3 2026 Actual | Prior Quarter | Notes |
| --- | --- | --- | --- |
| Annual Recurring Revenue (ARR) | $48.6M | $43.9M | +34.2% YoY growth |
| Gross Margin | 78.4% | 76.1% | Improved inference caching |
| Net Dollar Retention (NDR) | 118% | 115% | Enterprise tier expansion |
| Monthly Cash Burn | $420,000 | $510,000 | Down 17.6% QoQ |
| Active Enterprise Customers | 312 | 279 | Includes 14 Horizon Ventures portfolio accounts |

## Risks and Operational Flags
- **SOC 2 Type II Audit Delay**: External audit evidence collection with Verity Assurance is running two weeks behind schedule, creating potential delays for three enterprise procurement deals.
- **Single-Region GPU Concentration**: 82% of production inference workloads currently run in `us-east-1`, exposing the platform to regional availability risk during peak hours.
- **EMEA Foreign Exchange Volatility**: Unhedged EUR-denominated contracts (~19% of new bookings) reduced recognized USD revenue by $280,000 in Q3.

## Action Items and Milestones
- Finalize SOC 2 Type II evidence package and submit to Verity Assurance — **Owner:** Sarah Chen (VP of Security) — **Deadline:** 2026-10-30
- Deploy active-active multi-region failover cluster in `eu-central-1` — **Owner:** David Park (Principal Infrastructure Engineer) — **Deadline:** 2026-11-15
- Implement automated FX hedging policy for EMEA enterprise contracts above $100,000 — **Owner:** Finance & Treasury Team — **Deadline:** 2026-12-01
