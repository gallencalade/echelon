export const ROLE_IDS = Object.freeze({
  PROTAGONIST: 'protagonist',
  COMMANDER: 'commander',
  ADMINISTRATOR: 'administrator',
  EXECUTOR: 'executor',
  INSPECTOR: 'inspector',
});

export const ROLES = Object.freeze([
  Object.freeze({
    id: ROLE_IDS.PROTAGONIST,
    name: '主人公',
    scope: 'human',
    summary: '唯一人类所有者；只与指挥官直接对话，可下达指令、查看进度、取消任务与审批。',
  }),
  Object.freeze({
    id: ROLE_IDS.COMMANDER,
    name: '指挥官',
    scope: 'management',
    summary: '唯一、常驻、面向主人公的 AI 管理角色；处理短事务并分发长任务。',
  }),
  Object.freeze({
    id: ROLE_IDS.ADMINISTRATOR,
    name: '行政官',
    scope: 'management',
    summary: '指挥官的同等分身；每个长任务一个，是任务树真正的根节点。',
  }),
  Object.freeze({
    id: ROLE_IDS.EXECUTOR,
    name: '执行者',
    scope: 'execution',
    summary: '任务树节点；恰好绑定一个执行天赋。',
  }),
  Object.freeze({
    id: ROLE_IDS.INSPECTOR,
    name: '监察员',
    scope: 'supervision',
    summary: '独立审查角色；执行语义盲审与结构性监察，不属于执行树。',
  }),
]);

export const ROLE_BY_ID = Object.freeze(Object.fromEntries(ROLES.map((role) => [role.id, role])));
