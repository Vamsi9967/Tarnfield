"""Dan's corrected claims history: the same five years, with 2022 included.
Everything here is made up, like the rest of the sample documents."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_pdf import make_pdf

HEAD = "Sample document. All names and details are made up."

page1 = [
    (56, 56, 8, f"Larkmoor Hotel Group, claims history (revised) | {HEAD} Page 1 of 1"),
    (56, 92, 16, "Claims history"),
    (56, 118, 10, "Prepared by Coldwater Mutual on December 29, 2026"),
    (56, 134, 10, "Replaces the history dated December 14, 2026, which left out 2022 in error."),
    (56, 160, 10, "Insured Larkmoor Hotel Group"),
    (56, 176, 10, "Cover Property and general liability"),
    (56, 206, 12, "Claims by year"),
    (56, 228, 10, "Year Number of claims Type Paid"),
    (56, 246, 10, "2021 1 Storm damage $32,000"),
    (56, 262, 10, "2022 1 Burst pipe $47,000"),
    (56, 278, 10, "2023 0 None $0"),
    (56, 294, 10, "2024 1 Kitchen fire $168,000"),
    (56, 310, 10, "2025 1 Guest injury $12,000"),
    (56, 336, 10, "Total number of claims listed 4"),
    (56, 352, 10, "Total paid $259,000"),
    (56, 386, 12, "Detail"),
    (56, 406, 10, "2021 Storm damage at 1 Prospect Square, Cleveland. Roof and signage. Settled."),
    (56, 422, 10, "2022 Burst pipe at 128 Granary Street, Toledo. Water damage to two floors. Settled."),
    (56, 438, 10, "2024 Kitchen fire at 5 Millrace Street, Columbus. Extraction unit. Settled."),
    (56, 454, 10, "2025 Guest injury at 61 Lantern Lane, Dublin. Slip in reception. Settled."),
]

size = make_pdf([page1], "sample-files/larkmoor/claims-history-revised.pdf")
print(f"wrote sample-files/larkmoor/claims-history-revised.pdf ({size} bytes)")
