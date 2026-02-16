// adapter.ts
// ARCH (per your latest requirement):
// - adapter is a thin facade
// - adapter DOES NOT use provider/signer
// - adapter DOES NOT pass provider/signer to service/tools
// - adapter only forwards (args + optional network)
// - service/tools resolve provider/signer internally via runtime.ts

import type { Network } from "../config/types";

import { quoteExactInputSingleV2, quoteExactInputPathV2 } from "../read/quoteActions";
import { swapExactInputSingleV02, swapExactInputPathV02 } from "../actions/swapActions";
import { openPosition, increaseLiquidity, decreaseLiquidity, collectFees } from "../actions/positionActions";
import { listPositionsByOwner, getPositionInfo, getTokenIdFromTxHash } from "../read/positionReader";
import { uniswapDummyService } from "../read/dummyService";

/**
 * NOTE:
 * - Any input validation / normalization must happen in validate.ts (input boundary),
 *   not in adapter.
 * - Amount parsing (decimals) / symbol->address mapping should also be done upstream
 *   (validate/service), not here.
 */
export const uniswapAdapter = {
  // -------------------------
  // Quotes (read)
  // -------------------------
  async quoteExactInputSingle(args: {
    tokenIn: string;
    tokenOut: string;
    amountIn: bigint;
    fee: number;
    sqrtPriceLimitX96?: bigint;
    network?: Network;
  }) {
    const res = await quoteExactInputSingleV2(
      {
        tokenIn: args.tokenIn,
        tokenOut: args.tokenOut,
        amountIn: args.amountIn,
        fee: args.fee,
        sqrtPriceLimitX96: args.sqrtPriceLimitX96,
      },
      { network: args.network }
    );

    return { network: args.network, ...res };
  },

  async quoteExactInputPath(args: {
    tokens: string[];
    fees: number[];
    amountIn: bigint;
    network?: Network;
  }) {
    const res = await quoteExactInputPathV2(
      {
        tokens: args.tokens,
        fees: args.fees,
        amountIn: args.amountIn,
      },
      { network: args.network }
    );

    return { network: args.network, ...res };
  },

  // -------------------------
  // Swaps (write)
  // -------------------------
  async swapExactInputSingle(args: {
    tokenIn: string;
    tokenOut: string;
    fee: number;
    recipient: string;
    amountIn: bigint;
    amountOutMinimum: bigint;
    sqrtPriceLimitX96?: bigint;
    network?: Network;
  }) {
    const receipt = await swapExactInputSingleV02(
      {
        tokenIn: args.tokenIn,
        tokenOut: args.tokenOut,
        fee: args.fee,
        recipient: args.recipient,
        amountIn: args.amountIn,
        amountOutMinimum: args.amountOutMinimum,
        sqrtPriceLimitX96: args.sqrtPriceLimitX96,
      },
      { network: args.network }
    );

    return {
      network: args.network,
      txHash: receipt?.hash,
      status: receipt?.status,
      blockNumber: receipt?.blockNumber,
    };
  },

  async swapExactInputPath(args: {
    tokens: string[];
    fees: number[];
    recipient: string;
    amountIn: bigint;
    amountOutMinimum: bigint;
    network?: Network;
  }) {
    const receipt = await swapExactInputPathV02(
      {
        tokens: args.tokens,
        fees: args.fees,
        recipient: args.recipient,
        amountIn: args.amountIn,
        amountOutMinimum: args.amountOutMinimum,
      },
      { network: args.network }
    );

    return {
      network: args.network,
      txHash: receipt?.hash,
      status: receipt?.status,
      blockNumber: receipt?.blockNumber,
    };
  },

  // -------------------------
  // Liquidity / Positions (write)
  // -------------------------
  /**
   * addLiquidity = "open new position" (mint)
   * adapter does NOT embed mint details; it just forwards the already-prepared params.
   * If you want "smart add liquidity" (mint vs increase), that belongs in a service module,
   * not in adapter.
   */
  async addLiquidity(args: {
    params: Parameters<typeof openPosition>[0]; // PositionParams
    network?: Network;
  }) {
    const receipt = await openPosition(args.params, { network: args.network });
    return {
      network: args.network,
      txHash: receipt?.hash,
      status: receipt?.status,
      blockNumber: receipt?.blockNumber,
    };
  },

  async increaseLiquidity(args: {
    params: Parameters<typeof increaseLiquidity>[0];
    network?: Network;
  }) {
    const receipt = await increaseLiquidity(args.params, { network: args.network });
    return {
      network: args.network,
      txHash: receipt?.hash,
      status: receipt?.status,
      blockNumber: receipt?.blockNumber,
    };
  },

  async removeLiquidity(args: {
    params: Parameters<typeof decreaseLiquidity>[0];
    network?: Network;
  }) {
    const receipt = await decreaseLiquidity(args.params, { network: args.network });
    return {
      network: args.network,
      txHash: receipt?.hash,
      status: receipt?.status,
      blockNumber: receipt?.blockNumber,
    };
  },

  async collectFees(args: {
    params: Parameters<typeof collectFees>[0];
    network?: Network;
  }) {
    const receipt = await collectFees(args.params, { network: args.network });
    return {
      network: args.network,
      txHash: receipt?.hash,
      status: receipt?.status,
      blockNumber: receipt?.blockNumber,
    };
  },

  // -------------------------
  // Positions (read)
  // -------------------------
  async getPositions(args: { owner: string; network?: Network }) {
    const positions = await listPositionsByOwner(args.owner, { network: args.network });
    return { network: args.network, positions };
  },

  async getPositionInfo(args: { tokenId: number; network?: Network }) {
    const info = await getPositionInfo(args.tokenId, { network: args.network });
    return { network: args.network, info };
  },

  async getTokenIdFromTxHash(args: { txHash: string; owner?: string; network?: Network }) {
    const tokenId = await getTokenIdFromTxHash(args.txHash, {
      network: args.network,
      owner: args.owner,
    });
    return { network: args.network, tokenId };
  },

  /**
   * Health check:
   * adapter does not touch provider, so this should live in a read-service module
   * that uses runtime internally.
   * Keep it here as a thin forwarder once you add `healthCheckService`.
   */
  async dummy(args: { network?: Network }) {
    const res = await uniswapDummyService(args.network);
    return {
      layer: "adapter",
      ...res,
    };
  },
};