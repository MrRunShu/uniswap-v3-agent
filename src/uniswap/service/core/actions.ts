// src/plugins/uniswap/actions.ts
import type { Action, ActionResult } from "@elizaos/core";
import type { Network } from "../config/types"; // TODO: 改成你项目真实路径
import { uniswapAdapter } from "./adapter"; // TODO: 改成你项目真实路径

// -----------------------------
// Helper: args + ActionResult wrapper
// -----------------------------
function getArgs(options: any): any {
  // 兼容不同 Eliza runner 传参形态
  return options?.args ?? options?.data ?? options ?? {};
}

async function wrap<T>(
  fn: () => Promise<T>,
  okText?: (data: T) => string
): Promise<ActionResult> {
  try {
    const data = await fn();
    return {
      success: true,
      text: okText ? okText(data) : "ok",
      data: (data ?? {}) as any,
    };
  } catch (e: any) {
    return {
      success: false,
      text: "action failed",
      error: e?.message ?? e,
      data: {},
    };
  }
}

// -----------------------------
// 1) DUMP / PING（不触碰 provider/signer，不做 env/rpc）
// -----------------------------
export const uniswapDummyAction: Action = {
  name: "UNISWAP_DUMMY",
  similes: ["UNISWAP_DUMP", "UNISWAP_PING", "DEX_DUMMY"],
  description:
    "Run Uniswap dummy diagnostics. MUST be used when user asks: uniswap_dummy / diagnostics / check rpc / check provider.",
  examples: [
    [
      { name: "user", content: { text: "uniswap_dummy" } },
      { name: "assistant", content: { text: "Running Uniswap diagnostics…" } },
    ],
  ],
  validate: async () => true,
  handler: async (_runtime, _message, _state, options) => {
    const args = getArgs(options);
    const network = args.network;

    return wrap(
      async () => {
        const res = await uniswapAdapter.dummy({ network });
        return {
          layer: "actions",
          ...res,
        };
      },
      (r: any) => (r.ok ? "uniswap dummy ok ✅" : "uniswap dummy failed ❌")
    );
  },
};


// -----------------------------
// 2) QUOTE（只读）
// adapter 不使用 provider，service 内部用 runtime.getReadCtx
// -----------------------------
export const uniswapQuoteExactInputSingleAction: Action = {
  name: "UNISWAP_QUOTE_EXACT_INPUT_SINGLE",
  similes: ["UNISWAP_QUOTE", "QUOTE_SWAP", "UNISWAP_QUOTE_SINGLE"],
  description:
    "Get an on-chain quote for swapping tokenIn -> tokenOut using Uniswap v3 QuoterV2. No transactions.",
  examples: [
    [
      { name: "user", content: { text: "Quote exact input single" } },
      {
        name: "assistant",
        content: {
          text: 'Calling UNISWAP_QUOTE_EXACT_INPUT_SINGLE with {"tokenIn":"0x...","tokenOut":"0x...","amountIn":"1000000000000000000","fee":3000}.',
        },
      },
    ],
  ],
  validate: async () => true,
  handler: async (_runtime: any, _message: any, _state: any, options: any) => {
    const args = getArgs(options);

    const tokenIn = args.tokenIn;
    const tokenOut = args.tokenOut;
    const amountIn = args.amountIn;
    const fee = args.fee ?? 3000;
    const sqrtPriceLimitX96 = args.sqrtPriceLimitX96;
    const network: Network | undefined = args.network;

    return wrap(
      async () => {
        if (!tokenIn || !tokenOut || amountIn == null) {
          throw new Error(
            "UNISWAP_QUOTE_EXACT_INPUT_SINGLE missing params: tokenIn, tokenOut, amountIn"
          );
        }

        // adapter 只转发：不 parse decimals，不触碰 provider
        const res = await uniswapAdapter.quoteExactInputSingle({
          tokenIn,
          tokenOut,
          amountIn: BigInt(amountIn),
          fee: Number(fee),
          sqrtPriceLimitX96: sqrtPriceLimitX96 != null ? BigInt(sqrtPriceLimitX96) : undefined,
          network,
        });

        return res;
      },
      () => "quote ok"
    );
  },
};

// -----------------------------
// 3) SWAP（写链）
// adapter 不使用 signer，service 内部用 runtime.getWriteCtx
// -----------------------------
export const uniswapSwapExactInputSingleAction: Action = {
  name: "UNISWAP_SWAP_EXACT_INPUT_SINGLE",
  similes: ["UNISWAP_SWAP", "SWAP", "UNISWAP_SWAP_SINGLE"],
  description:
    "Execute a Uniswap v3 swap tokenIn -> tokenOut using Router02 exactInputSingle. This may send a transaction (gas).",
  examples: [
    [
      { name: "user", content: { text: "Swap exact input single" } },
      {
        name: "assistant",
        content: {
          text: 'Calling UNISWAP_SWAP_EXACT_INPUT_SINGLE with {"tokenIn":"0x...","tokenOut":"0x...","fee":3000,"amountIn":"1000000000000000000","amountOutMinimum":"0"}.',
        },
      },
    ],
  ],
  validate: async () => true,
  handler: async (_runtime: any, _message: any, _state: any, options: any) => {
    const args = getArgs(options);

    const tokenIn = args.tokenIn;
    const tokenOut = args.tokenOut;
    const fee = args.fee ?? 3000;
    const amountIn = args.amountIn;
    const amountOutMinimum = args.amountOutMinimum;
    const sqrtPriceLimitX96 = args.sqrtPriceLimitX96;
    const recipient = args.recipient; // 如果你决定由 service 自动填 recipient，这里可以不要求
    const network: Network | undefined = args.network;

    return wrap(
      async () => {
        if (!tokenIn || !tokenOut || amountIn == null || amountOutMinimum == null) {
          throw new Error(
            "UNISWAP_SWAP_EXACT_INPUT_SINGLE missing params: tokenIn, tokenOut, amountIn, amountOutMinimum"
          );
        }

        const res = await uniswapAdapter.swapExactInputSingle({
          tokenIn,
          tokenOut,
          fee: Number(fee),
          recipient, // 若你在 service 内部自动用 signer.getAddress()，可在 adapter/service 中改为可选
          amountIn: BigInt(amountIn),
          amountOutMinimum: BigInt(amountOutMinimum),
          sqrtPriceLimitX96: sqrtPriceLimitX96 != null ? BigInt(sqrtPriceLimitX96) : undefined,
          network,
        });

        return res;
      },
      () => "swap submitted"
    );
  },
};

// -----------------------------
// 4) ADD LIQUIDITY（写链）
// adapter 不嵌入 mint 语义：仅转发 params 给 service/tool
// -----------------------------
export const uniswapAddLiquidityAction: Action = {
  name: "UNISWAP_ADD_LIQUIDITY",
  similes: ["ADD_LIQUIDITY", "OPEN_POSITION", "MINT_POSITION"],
  description:
    "Open a Uniswap v3 LP position. Adapter does not embed mint details; it forwards prepared params to the service/tool.",
  examples: [
    [
      { name: "user", content: { text: "Add liquidity (open position)" } },
      {
        name: "assistant",
        content: {
          text: 'Calling UNISWAP_ADD_LIQUIDITY with {"params":{...},"network":"base"}',
        },
      },
    ],
  ],
  validate: async () => true,
  handler: async (_runtime: any, _message: any, _state: any, options: any) => {
    const args = getArgs(options);
    const params = args.params;
    const network: Network | undefined = args.network;

    return wrap(
      async () => {
        if (!params) throw new Error("UNISWAP_ADD_LIQUIDITY missing param: params");

        const res = await uniswapAdapter.addLiquidity({ params, network });
        return res;
      },
      () => "add liquidity submitted"
    );
  },
};

// -----------------------------
// 5) REMOVE LIQUIDITY（写链）
// -----------------------------
export const uniswapRemoveLiquidityAction: Action = {
  name: "UNISWAP_REMOVE_LIQUIDITY",
  similes: ["REMOVE_LIQUIDITY", "DECREASE_LIQUIDITY", "CLOSE_POSITION_PARTIAL"],
  description:
    "Decrease liquidity for a Uniswap v3 LP position tokenId. Adapter forwards prepared params to the service/tool.",
  examples: [
    [
      { name: "user", content: { text: "Remove liquidity (decrease)" } },
      {
        name: "assistant",
        content: { text: 'Calling UNISWAP_REMOVE_LIQUIDITY with {"params":{...}}.' },
      },
    ],
  ],
  validate: async () => true,
  handler: async (_runtime: any, _message: any, _state: any, options: any) => {
    const args = getArgs(options);
    const params = args.params;
    const network: Network | undefined = args.network;

    return wrap(
      async () => {
        if (!params) throw new Error("UNISWAP_REMOVE_LIQUIDITY missing param: params");
        return uniswapAdapter.removeLiquidity({ params, network });
      },
      () => "remove liquidity submitted"
    );
  },
};

// -----------------------------
// 6) LIST POSITIONS（只读）
// -----------------------------
export const uniswapListPositionsAction: Action = {
  name: "UNISWAP_LIST_POSITIONS",
  similes: ["LIST_POSITIONS", "GET_POSITIONS", "MY_POSITIONS"],
  description: "List all current Uniswap v3 LP positions owned by an address. No transactions.",
  examples: [
    [
      { name: "user", content: { text: "List positions for 0xabc..." } },
      { name: "assistant", content: { text: 'Calling UNISWAP_LIST_POSITIONS with {"owner":"0xabc..."}.' } },
    ],
  ],
  validate: async () => true,
  handler: async (_runtime: any, _message: any, _state: any, options: any) => {
    const args = getArgs(options);
    const owner = args.owner;
    const network: Network | undefined = args.network;

    return wrap(
      async () => {
        if (!owner) throw new Error("UNISWAP_LIST_POSITIONS missing param: owner");
        return uniswapAdapter.getPositions({ owner, network });
      },
      () => "positions fetched"
    );
  },
};

// -----------------------------
// Export list for plugin registration
// -----------------------------
export const uniswapActions: Action[] = [
  uniswapDummyAction,
  uniswapQuoteExactInputSingleAction,
  uniswapSwapExactInputSingleAction,
  uniswapAddLiquidityAction,
  uniswapRemoveLiquidityAction,
  uniswapListPositionsAction,
];
