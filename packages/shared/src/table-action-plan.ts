/** 可序列化的配置值，不允许函数、日期对象或非有限数字 */
export type TableActionValue =
  | null
  | boolean
  | number
  | string
  | TableActionValue[]
  | { [key: string]: TableActionValue };

/** 首批支持的受控配置动作；未实现的动作必须拒绝 */
export type TableAction =
  | { type: 'setFilters'; filters: Record<string, TableActionValue[]> }
  | {
      type: 'setSorts';
      sorts: Record<string, 'ascending' | 'descending' | null>;
    }
  | { type: 'setFormatRules'; rules: Array<Record<string, TableActionValue>> }
  | { type: 'setPivot'; pivot: Record<string, TableActionValue> | null };

/** 逆操作由执行器基于应用前状态生成，不信任外部输入 */
export interface TableActionPlan {
  id: string;
  source: 'ai' | 'user' | 'template';
  intent: string;
  confidence: number;
  actions: TableAction[];
}

/** 可预览并恢复的受控配置快照 */
export interface TableActionState {
  filters: Record<string, TableActionValue[]>;
  sorts: Record<string, 'ascending' | 'descending' | null>;
  rules: Array<Record<string, TableActionValue>>;
  /** 使用透视动作时须初始化，并绑定到宿主透视配置 */
  pivot?: Record<string, TableActionValue> | null;
}

/** 宿主提供的治理快照；声明不代替服务端认证、授权或版本检查 */
export interface TableActionContext {
  actorId: string;
  resourceId: string;
  dataVersion: string;
}

/** 配置提交事件，不表示业务数据写入或异步计算完成 */
export interface TableActionAuditEvent {
  planId: string;
  source: TableActionPlan['source'];
  intent: string;
  operation: 'apply' | 'rollback';
  timestamp: string;
  before: TableActionState;
  after: TableActionState;
  context?: TableActionContext;
}

/** 宿主须原子替换配置，并在失败时支持恢复原快照 */
export interface TableActionHost {
  getState(): TableActionState;
  /** 同步读取当前身份、资源和源版本；启用后预览及提交均强制检查 */
  getContext?(): TableActionContext;
  setState(state: TableActionState): void | Promise<void>;
  authorize?(plan: TableActionPlan): boolean | Promise<boolean>;
  audit?(event: TableActionAuditEvent): void | Promise<void>;
}
