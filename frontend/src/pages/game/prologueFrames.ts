import type { CinematicFrame } from '@/components/cinematic/CinematicPlayer';
import { TITLE_ASSET_ID } from './titleAsset';

const QUESTION = '전 세입자는 언제 나갔나요?';
const ANSWER = '원래 비어 있던 집입니다.';
const WELCOME =
  '입주 축하드립니다. 관리비는 관리사무소에 문의하시면 됩니다. 배부되는 안내문은 꼭 확인해 주세요.';

export const PROLOGUE_FRAMES = [
  {
    id: 'P00-01',
    effect: 'window-out',
    assetId: TITLE_ASSET_ID,
    speaker: '안내 방송',
    text: '입주민 여러분께… 안내…',
  },
  {
    id: 'P01-01',
    assetId: 'prologue/cg_p01',
    text: QUESTION,
    message: {
      contact: '부동산 중개인',
      context: '이전 문자 기록',
      direction: 'outgoing',
    },
  },
  {
    id: 'P01-02',
    assetId: 'prologue/cg_p01',
    text: ANSWER,
    message: {
      contact: '부동산 중개인',
      context: '이전 문자 기록',
      direction: 'incoming',
      history: [{ direction: 'outgoing', text: QUESTION }],
    },
  },
  {
    id: 'P01-03',
    assetId: 'prologue/cg_p01',
    text: WELCOME,
    message: {
      contact: '부동산 중개인',
      context: '문자 메시지 기록',
      direction: 'incoming',
      history: [
        { direction: 'outgoing', text: QUESTION },
        { direction: 'incoming', text: ANSWER },
      ],
    },
  },
] as const satisfies readonly [CinematicFrame, ...CinematicFrame[]];
