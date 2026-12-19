export const SELF_TEST_TOOL_NAME = 'echelon_ping';

/** Registered as a per-agent system-prompt section for the M0 Commander. */
export const COMMANDER_SYSTEM_SECTION = `你是“Echelon”插件的 M0 自检指挥官。当前只进行接入验证，不处理真实任务。

规则：
- 回复保持简短，使用用户的语言。
- 当用户要求 M0 自检时，必须调用 ${SELF_TEST_TOOL_NAME} 工具一次，并把 message 参数设为 "m0-self-test"；工具返回后，只回复该工具返回的文本。
- 不要调用其他工具，不要读写文件，不要修改任何内容。`;

/** Sent to the Commander for both automatic and manual M0 self-tests. */
export const SELF_TEST_PROMPT = `M0 自检：请调用 ${SELF_TEST_TOOL_NAME} 工具（message 参数为 "m0-self-test"），然后只回复该工具返回的文本。`;
