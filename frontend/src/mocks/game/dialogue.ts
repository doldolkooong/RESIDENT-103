import type { DialogueMessage, NpcId } from '@/types/game';

const YUJIN_PORTRAITS: Partial<Record<NonNullable<DialogueMessage['emotion']>, string>> = {
  neutral: 'neutral',
  friendly: 'neutral',
  anxious: 'worry',
  confused: 'confusion',
  afraid: 'fear',
};

export function createDialogueMessage(
  npcId: NpcId,
  role: DialogueMessage['role'],
  content: string,
  emotion: DialogueMessage['emotion'] = null,
): DialogueMessage {
  return {
    message_id: crypto.randomUUID(),
    npc_id: npcId,
    role,
    content,
    emotion,
    portrait_asset_id:
      role === 'npc' && npcId === 'NPC04'
        ? `npc/npc04/npc04_${YUJIN_PORTRAITS[emotion ?? 'neutral'] ?? 'neutral'}`
        : null,
  };
}

export function createFirstContact(recording: boolean): DialogueMessage {
  const content = recording
    ? '저녁에는 게시판을 한 번씩 보세요. 이상한 게 있으면… 그냥 사진으로 남겨요.'
    : '안녕하세요. 오늘 이사 오셨죠? 저 옆집 205호에 사는데요. 혹시 제 우편물이 그쪽으로 갔나요?';

  return createDialogueMessage('NPC04', 'npc', content, 'neutral');
}

export function generateYujinReply(message: string): DialogueMessage {
  const normalized = message.normalize('NFKC').trim();

  let content: string;
  let emotion: DialogueMessage['emotion'] = 'neutral';

  if (/의심|거짓말|누구|믿을|수상/.test(normalized)) {
    content = '아, 당연히 의심스러울 수 있죠. 문 앞에 놔두셔도 돼요.';
    emotion = 'anxious';
  } else if (/아파트|관리|게시판|규칙|안내문/.test(normalized)) {
    content = '저녁에는 게시판을 한 번씩 보세요. 이상한 게 있으면… 그냥 사진으로 남겨요.';
  } else if (/우편|편지|205호/.test(normalized)) {
    content = '이사하자마자 번거롭게 해서 죄송해요.';
    emotion = 'friendly';
  } else {
    content = '여기 비 오면 배관 소리가 좀 심해요.';
  }

  return createDialogueMessage('NPC04', 'npc', content, emotion);
}
