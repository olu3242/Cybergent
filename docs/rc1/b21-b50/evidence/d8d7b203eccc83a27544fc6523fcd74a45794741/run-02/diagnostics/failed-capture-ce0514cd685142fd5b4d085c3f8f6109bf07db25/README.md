# Failed capture attempt — preserved raw evidence

Cybergents `ce0514cd685142fd5b4d085c3f8f6109bf07db25` / I-WAY `9e5b44d4773c8cc8d347018cb82ff783a5ba12a1`. This optional PostgreSQL/browser invocation failed at the overall 120-second test deadline. Partial HTML/PNG files are retained exactly as written and do not establish a completed golden/browser result. The original command receipt and failed Vitest JSON are included. No completed synthetic-smb-service.json was written.

The full non-capture suites at this source passed separately. The later d8d7b20 capture candidate changes only the optional capture-mode test allowance to 300 seconds; normal test, production HTTP, authorization and execution-lease limits remain unchanged. T32 remains unaccepted; hosted blocked and production NO-GO.
