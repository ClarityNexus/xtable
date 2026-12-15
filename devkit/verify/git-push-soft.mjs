#!/usr/bin/env node
/**
 * 在 bumpp 完成 publish / commit / tag 之后尝试推送。
 * git 远端失败时仅警告并以 0 退出，避免中断同一次多包 release 链。
 */
import { spawnSync } from 'node:child_process';

const result = spawnSync('git', ['push', '--follow-tags'], {
  stdio: 'inherit',
  shell: false,
});

if (result.error) {
  console.warn(
    `[release] git push 未能启动（${result.error.message}）；publish/commit/tag 可能已成功，不中断后续包`,
  );
  process.exit(0);
}

if (result.status !== 0) {
  console.warn(
    `[release] git push 失败（exit ${result.status ?? 'null'}）；publish/commit/tag 可能已成功，不中断后续包`,
  );
  process.exit(0);
}
