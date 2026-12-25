# Linchpin

**See how many signatures it takes to replace a Stellar contract’s code, straight from the network.**

![A report: a wheel held on its axle by four orange pins, and a counter that reads 4](docs/images/report.png)

A Stellar contract can swap its own code and keep the same address. You read the code, you trust it, you deposit, and then whoever holds the upgrade key can put different code there. Neither the address nor the code tells you how many people have to agree before that happens.

Linchpin does. Paste a contract address and it answers with a number.

**Live: [linchpin-eta.vercel.app](https://linchpin-eta.vercel.app)**

Docs: [linchpin-eta.vercel.app/docs](https://linchpin-eta.vercel.app/docs)

## Who it is for

- **People about to deposit**, who want to know whether one key stands between their money and different code.
- **Teams**, who want to prove their upgrade key is held by several people, or fail their own build when it isn't.
- **Wallets and auditors**, who can read the same answer as JSON.

## Check it in a minute

No wallet, key or account needed.

1. Open [Reflector's report](https://linchpin-eta.vercel.app/c/CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M). Reflector is a price oracle on mainnet, and any 4 of its 7 signers can replace its code.
2. Open [our own demo vault's report](https://linchpin-eta.vercel.app/c/CAQQ4ZA77LYNOZ2L63S6ESQPBSSIGXOB3CGDORHTCZ7TBD45F7XQGSAL) on testnet. One signature is enough.
3. Open **Raw evidence** on either report to see what the network itself returned.
4. Press **Pull the pin** on the first page, then follow the three transactions under it.

## How to run

You need Node 22.18 or later and pnpm. There are no environment variables, keys or accounts to set up.

```bash
git clone https://github.com/promise-paula/linchpin && cd linchpin
pnpm install
pnpm linchpin CALI2BYU2JE6WVRUFYTS6MSBNEHGJ35P4AVCZYF3B6QOE3QKOB2PLE6M
```

That asks mainnet and answers in the terminal. For the site, run `pnpm dev` and open http://localhost:3000.

Nothing is mocked. Every report is read from the network, and the site keeps an answer for about a minute. Two things are saved rather than live, and both show their date: the count of 439 contracts below, and the example on the first page if testnet does not answer.

| Command | What it does |
| --- | --- |
| `pnpm linchpin <address>` | Reports on a mainnet contract. Add `--testnet` for testnet, `--json` for the full report. |
| `pnpm linchpin <address> --at-least 2` | Exits with status 2 when fewer than two signatures are enough. Use it in CI. |
| `pnpm demo` | Creates accounts on testnet and runs the whole story below, with real transactions. |
| `pnpm census` | Repeats the count across 439 listed contracts. |
| `pnpm test` | Runs the TypeScript tests. No network needed. |
| `pnpm run ci` | Runs every check on a clean copy of the last commit. Needs Rust and gitleaks too. |
| `cd contracts && cargo test` | Runs the contract tests. No network needed. |
| `pnpm dev` | Runs the site locally. |

## What happened on testnet

We ran this on 22 December 2026 with accounts made for it. `pnpm demo` repeats it with new ones.

| Step | Result | Transaction |
| --- | --- | --- |
| Alice reads a vault's code and deposits 500 XLM | Accepted | [`6e095f25`](https://stellar.expert/explorer/testnet/tx/6e095f255097d7ab259c1554be87a4f0231bfa7081a3ed4ec2969132b2a9994d) |
| The admin signs once and replaces the code | Accepted. The address is the same | [`2082a319`](https://stellar.expert/explorer/testnet/tx/2082a31960b17b13b744d078d8354694dff8ff36894c2c1ec2548c6424f88c2a) |
| The new code sends her 500 XLM to the admin | Accepted | [`f07e8998`](https://stellar.expert/explorer/testnet/tx/f07e8998366206d20d519788a5abfc3cc7ed9ef0b69ff0c09782729129a3e2f3) |
| Bob signed the same deposit through the guard. It arrives after the swap | **Refused by the network.** No XLM moved | [`6259b0b0`](https://stellar.expert/explorer/testnet/tx/6259b0b0030ef8bf63eba7fd05129a61139e501a0dd75ff17e07883521ea6fd1) |
| A second vault is held by two signers. One of them tries to replace its code | Refused before it reached the ledger | none |
| Both of them sign | Accepted. Linchpin had said two | [`585c2478`](https://stellar.expert/explorer/testnet/tx/585c24789cc70abec3ebdaa2d6c0e6d3c51fad6913a147fb805701a91e9c0e4a) |

The network's own record of each transaction is saved in [docs/evidence](docs/evidence/testnet-demo-2026-12-22.json), because testnet gets reset.

Contracts on testnet: [demo vault `CAQQ4…GSAL`](https://stellar.expert/explorer/testnet/contract/CAQQ4ZA77LYNOZ2L63S6ESQPBSSIGXOB3CGDORHTCZ7TBD45F7XQGSAL) and [guard `CAICD…ALLX`](https://stellar.expert/explorer/testnet/contract/CAICDUKN33KVRRK2FHJUVPI4J3WHXPE4GSMILRKHDTNUXT472LXSALLX).

## What we found on mainnet

On 22 December 2026 we asked the question of all 439 mainnet contracts in the [Stellar ecosystem list by Lumen Loop](https://github.com/lumenloop/stellar-ecosystem-db) (CC BY 4.0), between ledgers 66,138,032 and 66,138,055.

| What it takes to replace the code | Contracts |
| --- | ---: |
| 1 signature is enough | 48 |
| 2 to 4 signatures are enough | 11 |
| Another contract decides | 5 |
| Signatures only start a change that lands later | 216 |
| Linchpin could not tell | 6 |
| The code cannot be replaced | 153 |

Those 48 are controlled by 21 accounts. Of the 216, 205 belong to one family of contracts that share a single account needing two signatures. The list covers known projects, not all of Stellar.

We publish totals and not names. A list of single-key contracts would help a thief before it helped a user.

## Why it is worth having

**Who would use it.** The Stellar Development Foundation's own [DeFi security standards](https://stellar.org/blog/ecosystem/stellar-defi-security-standards-and-best-practices) warn about "an upgrade path that can replace the contract logic users are trusting", and ask teams for "multisig with meaningful thresholds". Until now a depositor could not check whether a team had done it without reading the code and the ledger by hand. A team can also put `--at-least 2` in its build, so the answer never slips back to one.

**What is new.** The Stellar tools we found rehearse an upgrade you are about to make, report who signed upgrades that already happened, or list admins collected by hand. Linchpin answers before anything happens, for any deployed contract, even one that has never been upgraded. It needs no source code and no help from the team, because it simulates the contract's own upgrade function against the live network. We found no other tool that does this.

**What it needs from Stellar.** Simulation that records which addresses must authorize a call, the `executable_update` event, interfaces stored on the ledger, and accounts with weighted signers. The answer depends on all four.

## How it works

1. **Look for the instruction.** A contract can replace itself only if its compiled code imports one of two host functions. If it imports neither, no signature can change it.
2. **Rehearse the swap.** Linchpin simulates the contract's own upgrade function, passing the hash of the code it *already* runs, so the rehearsal asks for no change. The network answers with every address that must authorize the call. It also emits an `executable_update` event when the call really replaces the code, which is how Linchpin tells "replaces it now" from "starts a change that lands later".
3. **Count.** For each account, Linchpin reads the signers, their weights and the threshold from the ledger, and takes the heaviest signers until they reach it. If a contract has to approve, it asks the same question of that contract.

"Replaces it now" always comes from the network's own event. "Starts a change" is weaker evidence: the call succeeded, replaced nothing yet, and the function's name says it is for upgrades. Nothing is ever signed or sent.

### The guard

Knowing the number doesn't stop a swap that lands a second before your deposit. [The guard](contracts/guard/src/lib.rs) does. You pass it the code hash you reviewed, and it makes your call only while the target still runs that code, inside the same transaction. It has no owner, holds nothing and cannot be replaced.

### Where things are

| Path | What is there |
| --- | --- |
| [src/linchpin](src/linchpin) | The engine: reading, rehearsing, counting and the wording every surface shares |
| [src/cli](src/cli) | Command line, testnet demo and census |
| [src/app](src/app), [src/components](src/components) | The site |
| [contracts](contracts) | The guard, the demo vault and the code that replaces it |
| [test](test) | Engine tests, including delayed changes, locked accounts and contracts that decide for each other |

## Limits

- **The count is enough, not a proven minimum.** A contract may have a cheaper route that Linchpin did not find.
- **One signature can still be well guarded**, by a hardware wallet or by a key several people hold in parts. The ledger shows one signer either way. In the same way, several signers can be one person.
- **It answers one question.** Code that cannot be replaced can still have bugs, or an admin who can move funds.
- **Some contracts can't be read.** If the upgrade function takes arguments Linchpin can't fill in, or refuses the rehearsal, it says so.
- **The guard is on testnet only and has not been audited.** It checks the target's own code, not other contracts the target calls. A contract that relies on being called directly by your account may not work through it.
- **It depends on public RPC servers.** When they are down, Linchpin says it could not reach the network. Use `--rpc` to choose your own.

## Licence

[MIT](LICENSE). The Besley typeface is under the [SIL Open Font License](src/assets/besley-LICENSE.txt).
