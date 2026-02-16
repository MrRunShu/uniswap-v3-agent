// src/plugins/uniswap/index.ts
import { uniswapActions } from "./service/core/actions";

export const uniswapPlugin = {
  name: "uniswap",
  description: "Uniswap v3 tools (quote/swap/lp) for the agent.",
  actions: uniswapActions,
};

export default uniswapPlugin;
