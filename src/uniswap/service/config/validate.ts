// src/plugins/uniswap/validate.ts
import { z } from "zod";
import { ethers } from "ethers";
import type { Network } from "../config/types";

// -----------------------------
// Shared primitives (coerce + normalize)
// -----------------------------

const NonEmptyString = z.string().trim().min(1, "Expected non-empty string");

// Strict EVM address -> checksum normalize
const Address = z
  .string()
  .trim()
  .refine((v) => ethers.isAddress(v), "Expected a valid EVM address")
  .transform((v) => ethers.getAddress(v));

// Strict uint (no decimals) -> bigint
// Accept: bigint | number (integer) | string ("123")
// Reject: "1.23", "-1", "abc"
const UIntBigInt = z.union([
  z.bigint(),
  z.number().refine(Number.isFinite, "Expected a finite number").refine(Number.isInteger, "Expected integer").refine((n) => n >= 0, "Expected non-negative integer").transform((n) => BigInt(n)),
  z.string().trim().refine((s) => /^\d+$/.test(s), "Expected unsigned integer string").transform((s) => BigInt(s)),
]);

// int: "600" -> 600, 600 -> 600
const Int = z.coerce
  .number()
  .refine(Number.isFinite, "Expected a finite number")
  .refine(Number.isInteger, "Expected integer");

// number: "1" -> 1, 1 -> 1
const Num = z.coerce.number().refine(Number.isFinite, "Expected a finite number");

// fee tier: default 3000, only allow 500/3000/10000
const FeeTier = z
  .union([z.literal(500), z.literal(3000), z.literal(10000), Int])
  .transform((v) => Number(v))
  .refine((v) => v === 500 || v === 3000 || v === 10000, "fee must be one of 500, 3000, 10000")
  .default(3000);

// slippage percent: default 1, (0, 50]
const Slippage = Num.default(1).refine(
  (v) => v > 0 && v <= 50,
  "slippage must be > 0 and <= 50 (percent)"
);

// fraction: default 1, (0, 1]
const Fraction = Num.default(1).refine((v) => v > 0 && v <= 1, "fraction must be > 0 and <= 1");

// optional deadline (unix seconds)
const Deadline = z
  .union([Int, z.string().trim().refine((s) => /^\d+$/.test(s), "Expected unix timestamp seconds").transform((s) => Number(s))])
  .refine((v) => Number.isFinite(v) && v > 0, "deadline must be a positive unix timestamp");

// -----------------------------
// Optional: network parsing
// -----------------------------
const NetworkSchema = z
  .string()
  .trim()
  .toLowerCase()
  .transform((raw): Network => {
    if (raw === "base") return "base";
    if (raw === "basesepolia" || raw === "base-sepolia" || raw === "base_sepolia") return "baseSepolia";
    throw new Error(`Invalid parameter: network (expected "base" or "baseSepolia")`);
  });

export function parseNetwork(x: unknown): Network {
  return NetworkSchema.parse(x);
}

// -----------------------------
// Action-level schemas (typed clean args; NO options)
// -----------------------------

// Quote exact input single (QuoterV2)
const QuoteExactInputSingleSchema = z.object({
  tokenIn: Address,
  tokenOut: Address,
  amountIn: UIntBigInt, // wei
  fee: FeeTier,
  sqrtPriceLimitX96: UIntBigInt.optional(), // allow missing
});
export type QuoteExactInputSingleArgs = z.infer<typeof QuoteExactInputSingleSchema>;

// Quote exact input path
const QuoteExactInputPathSchema = z.object({
  tokens: z.array(Address).min(2, "tokens must have at least [tokenIn, tokenOut]"),
  fees: z.array(FeeTier).min(1, "fees must have at least one fee tier"),
  amountIn: UIntBigInt,
});
export type QuoteExactInputPathArgs = z.infer<typeof QuoteExactInputPathSchema>;

// Swap request (let service compute minOut if needed)
const SwapRequestSchema = z.object({
  tokenIn: Address,
  tokenOut: Address,
  amountIn: UIntBigInt, // wei
  fee: FeeTier,
  slippage: Slippage, // percent
  sqrtPriceLimitX96: UIntBigInt.optional(),
});
export type SwapRequestArgs = z.infer<typeof SwapRequestSchema>;

// Swap execution (if you decide to pass minOut directly)
const SwapExactInputSingleSchema = z.object({
  tokenIn: Address,
  tokenOut: Address,
  amountIn: UIntBigInt,
  amountOutMinimum: UIntBigInt,
  fee: FeeTier,
  recipient: Address.optional(), // allow service to fill from signer if omitted
  sqrtPriceLimitX96: UIntBigInt.optional(),
});
export type SwapExactInputSingleArgs = z.infer<typeof SwapExactInputSingleSchema>;

const SwapExactInputPathSchema = z.object({
  tokens: z.array(Address).min(2),
  fees: z.array(FeeTier).min(1),
  amountIn: UIntBigInt,
  amountOutMinimum: UIntBigInt,
  recipient: Address.optional(),
});
export type SwapExactInputPathArgs = z.infer<typeof SwapExactInputPathSchema>;

// Open position params (mint) — keep recipient/deadline optional so service can fill defaults
const OpenPositionParamsSchema = z
  .object({
    token0: Address,
    token1: Address,
    fee: FeeTier,
    tickLower: Int,
    tickUpper: Int,
    amount0Desired: UIntBigInt,
    amount1Desired: UIntBigInt,
    amount0Min: UIntBigInt.optional().default(0n),
    amount1Min: UIntBigInt.optional().default(0n),
    recipient: Address.optional(),
    deadline: Deadline.optional(),
  })
  .refine((x) => x.tickLower < x.tickUpper, {
    message: "tickLower must be < tickUpper",
    path: ["tickLower"],
  });
export type OpenPositionParams = z.infer<typeof OpenPositionParamsSchema>;

// Increase/Decrease liquidity params (minimal, keep deadline optional)
const DecreaseLiquidityParamsSchema = z.object({
  tokenId: UIntBigInt,
  liquidity: UIntBigInt,
  amount0Min: UIntBigInt.optional().default(0n),
  amount1Min: UIntBigInt.optional().default(0n),
  deadline: Deadline.optional(),
});
export type DecreaseLiquidityParams = z.infer<typeof DecreaseLiquidityParamsSchema>;

const CollectFeesParamsSchema = z.object({
  tokenId: UIntBigInt,
  recipient: Address.optional(),
  amount0Max: UIntBigInt.optional(), // if omitted service may set MaxUint128
  amount1Max: UIntBigInt.optional(),
});
export type CollectFeesParams = z.infer<typeof CollectFeesParamsSchema>;

// List positions
const ListPositionsSchema = z.object({
  owner: Address,
});
export type ListPositionsArgs = z.infer<typeof ListPositionsSchema>;

// Position info
const PositionInfoSchema = z.object({
  tokenId: UIntBigInt,
});
export type PositionInfoArgs = z.infer<typeof PositionInfoSchema>;

// TokenId from tx hash
const TokenIdFromTxHashSchema = z.object({
  txHash: NonEmptyString, // keep as string; hash format check can be added if you want
  owner: Address.optional(),
});
export type TokenIdFromTxHashArgs = z.infer<typeof TokenIdFromTxHashSchema>;

// -----------------------------
// Public validators (input boundary)
// -----------------------------
function asObject(options: any): Record<string, any> {
  return options && typeof options === "object" ? options : {};
}

/** UNISWAP_DUMP has no params */
export function validateDumpArgs(_options: any): true {
  return true;
}

export function validateQuoteExactInputSingleArgs(options: any): QuoteExactInputSingleArgs {
  return QuoteExactInputSingleSchema.parse(asObject(options));
}

export function validateQuoteExactInputPathArgs(options: any): QuoteExactInputPathArgs {
  return QuoteExactInputPathSchema.parse(asObject(options));
}

export function validateSwapRequestArgs(options: any): SwapRequestArgs {
  return SwapRequestSchema.parse(asObject(options));
}

export function validateSwapExactInputSingleArgs(options: any): SwapExactInputSingleArgs {
  return SwapExactInputSingleSchema.parse(asObject(options));
}

export function validateSwapExactInputPathArgs(options: any): SwapExactInputPathArgs {
  return SwapExactInputPathSchema.parse(asObject(options));
}

export function validateOpenPositionParams(options: any): OpenPositionParams {
  return OpenPositionParamsSchema.parse(asObject(options));
}

export function validateDecreaseLiquidityParams(options: any): DecreaseLiquidityParams {
  return DecreaseLiquidityParamsSchema.parse(asObject(options));
}

export function validateCollectFeesParams(options: any): CollectFeesParams {
  return CollectFeesParamsSchema.parse(asObject(options));
}

export function validateListPositionsArgs(options: any): ListPositionsArgs {
  return ListPositionsSchema.parse(asObject(options));
}

export function validatePositionInfoArgs(options: any): PositionInfoArgs {
  return PositionInfoSchema.parse(asObject(options));
}

export function validateTokenIdFromTxHashArgs(options: any): TokenIdFromTxHashArgs {
  return TokenIdFromTxHashSchema.parse(asObject(options));
}
