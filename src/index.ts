import { logger, type IAgentRuntime, type Project, type ProjectAgent, type Character } from '@elizaos/core';
import evmPlugin from "@elizaos/plugin-evm";
import bootstrapPlugin from "@elizaos/plugin-bootstrap";
import cryptohead from "./characters/cryptohead.json" assert { type: "json" };
import { ProjectStarterTestSuite } from './__tests__/e2e/project-starter.e2e';
import {TEST_MODE} from './uniswap/service/config/runtime.ts';

// ✅ 导入你的 Uniswap 插件
import { uniswapPlugin } from "./uniswap/index.ts"; 
import { uniswapAdapter } from './uniswap/service/core/adapter.ts';



// 初始化函数
const initCharacter = ({ runtime }: { runtime: IAgentRuntime }) => {
  logger.info('Initializing character');
  logger.info({ name: cryptohead.name }, 'Name:');
  
};


// ✅ 构造插件数组，支持 DEV_MODE 动态启用
if (TEST_MODE === true) {
  console.log("🚧 Running in TEST MODE");
} else {
  console.log("🚀 Running in PRODUCTION MODE");
}



const devPlugins = [bootstrapPlugin, evmPlugin, uniswapPlugin];

export const projectAgent: ProjectAgent = {
  character: cryptohead as Character,
  init: async (runtime: IAgentRuntime) => await initCharacter({ runtime }),
  plugins: devPlugins, 
  tests: [ProjectStarterTestSuite],
};

// 项目定义
const project: Project = {
  agents: [projectAgent],
};

export default project;
