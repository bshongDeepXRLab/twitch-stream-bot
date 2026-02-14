import { loadConfig } from './config';
import { Orchestrator } from './orchestrator';
import { setGlobalLogLevel } from './utils/logger';

async function main() {
  const config = loadConfig();
  setGlobalLogLevel(config.logging.level);

  console.log('========================================');
  console.log('  Twitch 자동 방송 봇');
  console.log(`  봇 이름: ${config.persona.name}`);
  console.log(`  채널: ${config.twitch.channels.join(', ')}`);
  console.log('========================================');

  const orchestrator = new Orchestrator(config);
  await orchestrator.bootstrap();
}

main().catch((error) => {
  console.error('치명적 오류로 봇이 종료됩니다:', error);
  process.exit(1);
});
