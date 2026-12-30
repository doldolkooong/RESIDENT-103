import { createContext } from 'react';
import type { CinematicFrames } from '@/components/cinematic/CinematicPlayer';
import type { GameEvent, GameState } from '@/types/game';
import { TITLE_ASSET_ID } from './titleAsset';

export const PrologueContext = createContext(false);

const QUESTION = '전 세입자는 언제 나갔나요?';
const ANSWER = '원래 비어 있던 집입니다.';
const WELCOME =
  '입주 축하드립니다. 관리비는 관리사무소에 문의하시면 됩니다. 배부되는 안내문은 꼭 확인해 주세요.';

export const PROLOGUE_FRAMES = [
  {
    id: 'P00-01',
    effect: 'window-out',
    assetId: TITLE_ASSET_ID,
    caption: '해온시  ·  2026년 늦장마',
    speaker: '안내 방송',
    text: '입주민 여러분께… 안내…',
  },
  {
    id: 'P00-02',
    effect: 'window-out',
    assetId: TITLE_ASSET_ID,
    text: '택시가 골목을 빠져나갔다. 방송은 거기서 끊겼다.\n비에 젖은 가방 손잡이가 자꾸 손에서 미끄러졌다.',
  },
  {
    id: 'P00-03',
    effect: 'window-out',
    assetId: TITLE_ASSET_ID,
    caption: '서림아파트  ·  103동',
    text: '매물 사진을 다시 꺼내 봤다. 같은 건물이었다.\n사진을 찍은 날엔 집집마다 불이 켜져 있었다.',
    actions: [
      {
        label: '꺼진 창을 올려다본다',
        x: 68,
        y: 31,
        detail:
          '방금 저 창에 불이 켜져 있었는데.\n빗물을 닦아 내고 다시 봐도 몇 호인지는 알 수 없다.',
      },
      { label: '공동현관으로 들어간다', x: 78, y: 58 },
    ],
  },
  {
    id: 'P00-04',
    assetId: 'bg/l03_normal',
    caption: '2층  ·  공동 복도',
    text: '보증금 백만 원에 월세 십오만 원.\n중개인이 보내 준 방 중에 오늘 바로 짐을 들일 수 있는 곳은 여기뿐이었다.',
  },
  {
    id: 'P00-05',
    assetId: 'bg/l03_normal',
    text: '가방 바퀴가 바닥 틈에 걸릴 때마다 복도 끝에서 똑같은 소리가 났다.\n204호 앞에서 멈춰 섰다.',
    actions: [
      {
        label: '잠시 귀를 기울인다',
        x: 41,
        y: 42,
        detail:
          '잠잠하다. 손잡이에서 손을 놓자 바퀴가 반 바퀴쯤 더 굴렀다.\n이번엔 한 번만 들렸다.',
      },
      { label: '204호 열쇠를 돌린다', x: 82, y: 48 },
    ],
  },
  {
    id: 'P01-entry',
    assetId: 'bg/l02_normal',
    caption: '20:00  ·  204호',
    text: '문을 닫자 비 냄새 대신 오래된 서랍 냄새가 났다.\n젖은 운동화를 벗어 가지런히 돌려놓았다.',
  },
  {
    id: 'P01-room',
    assetId: 'prologue/cg_p01',
    text: '오후에 먼저 보내 둔 상자들이 거실에 그대로 있었다.\n어디서 물이 떨어지는 소리가 들렸다.',
    actions: [
      {
        label: '싱크대를 살핀다',
        x: 16,
        y: 36,
        detail:
          '수도꼭지를 끝까지 잠갔다. 한 방울이 더 떨어졌다.\n그제야 빗소리 사이로 낡은 냉장고가 웅웅거리는 소리가 들렸다.',
      },
      {
        label: '창밖을 본다',
        x: 57,
        y: 32,
        detail:
          '비어 있는 그네 하나가 조금씩 흔들렸다.\n유리창에 비친 내 어깨 너머로 이삿짐 상자들이 겹쳐 보였다.',
      },
      { label: '짐 상자를 뜯는다', x: 23, y: 58 },
    ],
  },
  {
    id: 'P01-phone',
    assetId: 'prologue/cg_p01',
    text: '테이프를 반쯤 뜯었을 때 휴대전화가 울렸다.\n중개인이다. 새 문자 위에 계약하던 날 주고받은 말이 남아 있었다.',
    actions: [{ label: '문자를 확인한다', x: 64, y: 56 }],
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
  {
    id: 'P01-after',
    assetId: 'prologue/cg_p01',
    text: '그때는 ‘오래 비어 있었다’는 뜻으로 읽었다.\n지금 보니 ‘원래’라고 적혀 있다.',
  },
  {
    id: 'P01-table',
    assetId: 'prologue/cg_p01',
    text: '휴대전화를 내려놓고 계약서를 펼쳤다.\n오른쪽 아래를 쓸어 보니 손톱 끝에 가느다란 홈이 걸렸다.',
    actionLabel: '테이블을 살펴본다',
  },
] as const satisfies CinematicFrames;

const contract = [
  {
    id: 'P01-mark',
    assetId: 'prologue/cg_p01',
    text: '종이를 기울여 보았다. 누군가 이 위에 다른 종이를 얹고 글씨를 쓴 모양이다.\n여러 번 덧그은 자국만 깊고, 한 글자도 읽히지 않았다.',
  },
  {
    id: 'P02-sound',
    assetId: 'bg/l01_normal',
    text: '사락.\n계약서를 내려놓은 뒤에도 종이 스치는 소리가 났다.',
  },
  {
    id: 'P02-under',
    assetId: 'prologue/cg_p02',
    caption: '204호  ·  현관 쪽에서',
    text: '문 밑으로 종이 한 장이 미끄러져 들어오다 멎었다.\n복도에서 누군가 걸어가는 소리가 났다.',
    actionLabel: '현관 쪽을 살핀다',
  },
] as const;

const knock = [
  {
    id: 'P02-rule',
    caption: '20:10  ·  최초 생활 수칙',
    assetId: 'bg/l02_notice',
    text: '내 이름이 명단에 없으면 관리사무소에 오지 말라고?\n그럼 어디 가서 물어보라는 거지.',
  },
  { id: 'P02-knock', assetId: 'bg/l02_normal', text: '똑.  똑.', sound: 'double' },
  {
    id: 'P02-wait',
    assetId: 'bg/l02_normal',
    text: '나는 숨을 죽였다.\n냉장고가 조용해지자 빗소리만 남았다.',
    actions: [
      {
        label: '문구멍을 들여다본다',
        x: 54,
        y: 35,
        detail: '복도 끝 창문이 작고 둥글게 보인다.\n시야 안에는 아무도 없다.',
      },
      { label: '조금 더 기다린다', x: 49, y: 56 },
    ],
  },
  { id: 'P02-last', assetId: 'bg/l02_normal', text: '똑.', sound: 'single' },
  {
    id: 'P02-light',
    assetId: 'bg/l02_normal',
    text: '“누구세요?”\n대답은 없었다. 그때, 꺼져 있던 인터폰에 불이 들어왔다.',
    actionLabel: '연락 방법을 고른다',
  },
] as const;

const contact: Record<string, CinematicFrames> = {
  first_contact_door: [
    {
      id: 'P03-door',
      assetId: 'prologue/cg_p03',
      caption: '20:15  ·  첫 이웃',
      text: '문을 열었다. 노크 소리는 코앞에서 났는데, 문 앞은 비어 있었다.\n205호 표찰 아래에서 여자가 나를 보고 웃었다.',
      actionLabel: '인사를 듣는다',
    },
  ],
  first_contact_intercom: [
    {
      id: 'P03-screen',
      assetId: 'bg/l02_normal',
      caption: '20:15  ·  인터폰',
      text: '화면 속 여자가 먼저 입을 열었다.\n입술이 다물어진 뒤에야 수화기에서 목소리가 새어 나왔다.',
      actionLabel: '수화기를 귀에 댄다',
    },
  ],
  first_contact_recording: [
    {
      id: 'P03-record',
      assetId: 'bg/l02_normal',
      caption: '20:15  ·  부재중 연락',
      text: '벨이 멎을 때까지 기다렸다.\n잠시 후 녹음 표시등이 깜빡였다.',
      actionLabel: '녹음을 재생한다',
    },
  ],
};

const roster = [
  {
    id: 'P04-list',
    assetId: 'bg/l03_normal',
    caption: '20:25  ·  공동 복도',
    text: '내 이름 바로 아래에서 손가락이 멎었다.\n205호. 공실.',
  },
  {
    id: 'P04-static',
    assetId: 'bg/l03_normal',
    text: '스피커에서 짧게 잡음이 샜다.\n명단을 맨 위부터 다시 읽었다. 마지막 줄은 그대로였다.',
    actionLabel: '게시판에서 물러선다',
  },
] as const;

const secondCall = [
  {
    id: 'P05-return',
    assetId: 'bg/l02_normal',
    caption: '20:30  ·  204호 현관',
    text: '집으로 돌아와 문을 잠갔다.\n걸쇠가 제자리에 들어가는 소리와 거의 동시에 벨이 울렸다.',
  },
  {
    id: 'P05-number',
    assetId: 'prologue/cg_p05',
    text: '발신 호실은 세 자리였다.\n방금 명단에서 몇 번이나 다시 읽었던 그 번호.',
    actionLabel: '인터폰을 확인한다',
  },
] as const;

export function prologueScene(state: GameState, events: GameEvent[]): CinematicFrames | undefined {
  if (state.chapter.id !== 'CH00') return;

  const scene = state.pending_events[0]?.payload;
  if (scene?.scene_id === 'P05') return secondCall;
  if (scene?.scene_id === 'P03') return contact[String(scene.contact_method)];

  for (const { type, payload } of events) {
    if (type === 'evidence_acquired' && payload.evidence_id === 'E01') return contract;
    if (type !== 'horror_triggered') continue;
    if (payload.scene_id === 'H01') return knock;
    if (payload.scene_id === 'H03') return roster;
  }
}
