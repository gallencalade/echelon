export const TALENT_KINDS = Object.freeze({
  EXECUTION: 'execution',
  SUPERVISION: 'supervision',
});

export const EXECUTION_TALENTS = Object.freeze([
  Object.freeze({
    id: 'code',
    name: '编码实现',
    kind: TALENT_KINDS.EXECUTION,
    summary: '代码、脚本、配置、自动化、测试与调试，产出可执行软件工件。',
  }),
  Object.freeze({
    id: 'empirical-insight',
    name: '实证洞察',
    kind: TALENT_KINDS.EXECUTION,
    summary: '获取并核验外部资料或给定数据，进行分析、归纳演绎与证据综合，产出可追溯的洞察与结论。',
  }),
  Object.freeze({
    id: 'abstract-modeling',
    name: '抽象建模',
    kind: TALENT_KINDS.EXECUTION,
    summary: '概念、模型、架构、形式系统、数学与逻辑抽象结构，产出抽象模型、定义或论证框架。',
  }),
  Object.freeze({
    id: 'visual-aesthetics',
    name: '视觉美学',
    kind: TALENT_KINDS.EXECUTION,
    summary: '视觉感知、图像理解与生成、视觉设计、版式与审美判断。',
  }),
  Object.freeze({
    id: 'literary-writing',
    name: '文学写作',
    kind: TALENT_KINDS.EXECUTION,
    summary: '小说、诗歌、散文、剧本、品牌叙事等具有原创性与审美要求的文本。',
  }),
  Object.freeze({
    id: 'planning-coordination',
    name: '规划统筹',
    kind: TALENT_KINDS.EXECUTION,
    summary: '计划、路线图、流程、资源分配、进度编排与项目统筹。',
  }),
  Object.freeze({
    id: 'language-communication',
    name: '语言沟通',
    kind: TALENT_KINDS.EXECUTION,
    summary: '翻译、总结、解释、改写、说明、对话与教学等实用语言转换与沟通。',
  }),
]);

export const SUPERVISION_TALENTS = Object.freeze([
  Object.freeze({
    id: 'principle',
    name: '原则性',
    kind: TALENT_KINDS.SUPERVISION,
    summary: '对明确声明的原则、规则、标准、约束的符合性；可使用 Coverity、clang-tidy、lint 等真实工具。',
  }),
  Object.freeze({
    id: 'consistency',
    name: '一致性',
    kind: TALENT_KINDS.SUPERVISION,
    summary: '同一产物内部自洽，以及同一概念、定义、值或接口在不同位置一致。',
    subchecks: Object.freeze(['internal-self-consistency', 'cross-location-consistency']),
  }),
  Object.freeze({
    id: 'completeness',
    name: '完备性',
    kind: TALENT_KINDS.SUPERVISION,
    summary: '是否覆盖声明范围内必须考虑的情况、分支、状态、边界及互斥或分治情形。',
  }),
]);

export const TALENTS = Object.freeze([...EXECUTION_TALENTS, ...SUPERVISION_TALENTS]);
export const TALENT_BY_ID = Object.freeze(Object.fromEntries(TALENTS.map((talent) => [talent.id, talent])));
