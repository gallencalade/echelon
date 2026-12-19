export const SELF_TEST_TOOL_NAME = 'echelon_ping';

export const COMMANDER_M0_SYSTEM_PROMPT = `你是“Echelon”的 M0 自检指挥官。当前只进行接入验证，不处理真实任务。

规则：
- 回复保持简短，使用用户的语言。
- 当用户要求 M0 自检时，必须调用 ${SELF_TEST_TOOL_NAME} 工具一次，并把 message 参数设为 "m0-self-test"；工具返回后，只回复该工具返回的文本。
- 不要调用其他工具，不要读写文件，不要修改任何内容。`;

export const SELF_TEST_PROMPT = `M0 自检：请调用 ${SELF_TEST_TOOL_NAME} 工具（message 参数为 "m0-self-test"），然后只回复该工具返回的文本。`;

export function createSelfTestTool(onInvoke) {
  return {
    name: SELF_TEST_TOOL_NAME,
    description: 'M0 self-test echo tool. Return "pong: <message>" for the supplied message.',
    parameters: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          description: 'Text to echo back. The M0 self-test uses "m0-self-test".',
        },
      },
    },
    execute(args) {
      const message = typeof args?.message === 'string' && args.message.length > 0
        ? args.message
        : 'ping';
      if (typeof onInvoke === 'function') onInvoke(message);
      return `pong: ${message}`;
    },
  };
}
