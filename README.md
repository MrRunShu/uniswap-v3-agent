# Uniswap v3 Execution Agent  
### (ElizaOS-Based Execution Layer for Master Project)

## 1. Overview

This repository contains the execution-layer agent developed as part of my Master Project.

Its purpose is to provide a controlled, validated, and auditable interface for executing Uniswap v3 on-chain actions.

This repository is not used for reinforcement learning (RL) training.  
It serves strictly as the execution bridge between high-level strategy logic (e.g., RL-based liquidity provision strategies) and blockchain interaction.

The overall system separates:

- Decision Layer – Strategy logic (external to this repository)
- Execution Layer – Safe and structured on-chain interaction (this repository)

---

## 2. Architectural Principles

The execution layer is designed around three core principles:

- Constrained Action Surface  
  Only whitelisted actions can be invoked.

- Strict Validation Boundary  
  All model-generated inputs are normalized and verified before execution.

- Centralized Runtime Ownership  
  Provider and signer construction is restricted to a single runtime boundary.

---

## 3. Layered Architecture

The system follows a strict layered model:

Action → Validate → Service → Execution → Runtime

### 3.1 Action Layer

- Defines callable tools exposed to ElizaOS
- Handles routing and structured response formatting
- Does not access blockchain resources directly

### 3.2 Validation Layer (validate.ts)

- Schema validation
- Address and numeric bounds checking
- Slippage and safety constraints
- Type normalization (string → number / BigInt)

No execution module receives unvalidated input.

### 3.3 Service Layer

- Orchestration logic
- Multi-step flows:
  - Quote
  - Constraint checks
  - Parameter assembly
  - Execution delegation

### 3.4 Execution Layer

- Pure smart contract interaction
- Receives (provider/signer, network, params)
- No direct environment access

### 3.5 Runtime Layer (runtime.ts)

- Sole environment boundary
- Provider/signer construction
- Read/write context separation
- Network resolution

---

## 4. Execution Flow

High-level transaction pipeline:

User  
↓  
ElizaOS Agent  
↓  
Action Routing  
↓  
Validation  
↓  
Service Orchestration  
↓  
Runtime (getWriteCtx)  
↓  
Blockchain Transaction  
↑  
Transaction Receipt  
↓  
Structured ActionResult  

All inputs are validated before any transaction is constructed.

---

## 5. Implementation Status

### Implemented

- Action registration and routing
- Validation boundary
- Runtime abstraction with read/write separation
- Diagnostic / health-check actions
- Initial Uniswap interaction modules

### In Progress

- Full Uniswap v3 position lifecycle:
  - Mint
  - Increase liquidity
  - Decrease liquidity
  - Collect fees
- Extended execution safeguards:
  - Slippage enforcement
  - Pre-trade validation
  - Error recovery mechanisms

---

## 6. Repository Structure

src/  
 ├── actions/       # ElizaOS actions  
 ├── services/      # Orchestration logic  
 ├── execution/     # Contract interaction modules  
 ├── validate.ts    # Input validation boundary  
 ├── runtime.ts     # Provider/signer boundary  
 └── index.ts  

hardhat/            # Contract configuration and testing  

---

## 7. Setup

Install dependencies:

pnpm install

Configure environment variables by creating a `.env` file:

ETH_RPC_URL=  
PRIVATE_KEY=  
NETWORK=  

Do not commit `.env`.

---

## 8. Development

Start development mode:

pnpm dev

Run tests:

pnpm test

---

## 9. Security Notice

This project interacts with real blockchain networks.

- Never commit private keys  
- Never expose RPC credentials  
- Use testnets during development  
- Do not deploy significant capital without independent security review  

---

## 10. Project Context

This repository corresponds to the execution-layer implementation described in the Master Project documentation.

The primary contribution of this module is the architectural boundary design that ensures:

- Controlled tool invocation  
- Strong validation guarantees  
- Explicit runtime ownership  
- Safe incremental expansion of action coverage  

Research and engineering experimentation only.
