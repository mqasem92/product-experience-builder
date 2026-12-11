# Knowledge inbox

Put knowledge packages here (`<id>-v<N>.kb.zip`, one per product: official product documentation, searched on this computer), then tell Claude Code
"I put a knowledge package in the inbox" or run `node factory/factory.js knowledge`.

A package moves to `archive/<date>/knowledge/` of the workspace once it is verified and installed. A refused one stays here with the reason, and the installed
version stays in use. Back to an earlier version: `node factory/factory.js knowledge rollback <id>`.
