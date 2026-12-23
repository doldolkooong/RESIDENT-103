import axios from 'axios';

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return '서버에 연결할 수 없습니다.';
    }

    return `요청에 실패했습니다. (${error.response.status})`;
  }

  return '예기치 않은 오류가 발생했습니다.';
}
