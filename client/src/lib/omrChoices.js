/**
 * OMR 선지(최대 10지선다) · 복수 정답("모두 고르시오") 공용 유틸리티
 * - 단일 정답: 정수 (1~10)
 * - 복수 정답: 정렬된 고유 정수 배열 (예: [1, 3, 5])
 */

export const MAX_OMR_CHOICES = 10;
export const MIN_OMR_CHOICES = 3;

export const CHOICE_SYMBOLS = ['', '①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];

const CIRCLED_MAP = {
  '①': 1, '②': 2, '③': 3, '④': 4, '⑤': 5,
  '⑥': 6, '⑦': 7, '⑧': 8, '⑨': 9, '⑩': 10,
};

export function clampChoiceCount(val, fallback = 5) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(MIN_OMR_CHOICES, Math.min(MAX_OMR_CHOICES, n));
}

export function choiceSymbol(num) {
  const n = Number(num);
  return CHOICE_SYMBOLS[n] || String(num);
}

/**
 * 단일/복수/문자열 답안을 정렬된 고유 정수 배열 [1..10]으로 정규화
 */
export function toChoiceArray(val, maxChoices = MAX_OMR_CHOICES) {
  if (val === null || val === undefined || val === '') return [];
  const cap = clampChoiceCount(maxChoices, MAX_OMR_CHOICES);
  const rawItems = Array.isArray(val)
    ? val
    : typeof val === 'number'
      ? [val]
      : String(val).match(/10|[1-9]|[①②③④⑤⑥⑦⑧⑨⑩]/g) || [];

  const set = new Set();
  for (const item of rawItems) {
    const mapped = typeof item === 'string' && CIRCLED_MAP[item] !== undefined
      ? CIRCLED_MAP[item]
      : parseInt(item, 10);
    if (Number.isInteger(mapped) && mapped >= 1 && mapped <= cap) {
      set.add(mapped);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

/**
 * 저장/상태용 정규화 값 (단일이면 숫자, 복수면 배열, 없으면 null)
 */
export function normalizeAnswerValue(val, maxChoices = MAX_OMR_CHOICES) {
  const arr = toChoiceArray(val, maxChoices);
  if (arr.length === 0) return null;
  return arr.length === 1 ? arr[0] : arr;
}

export function hasAnswerValue(val) {
  return toChoiceArray(val).length > 0;
}

export function isMultiChoiceAnswer(val) {
  return Array.isArray(val) && val.length > 1;
}

/**
 * 두 답안(단일/복수 무관)이 완전히 일치하는지 비교 ("모두 고르시오"는 전원 일치해야 정답)
 */
export function areChoicesEqual(studentVal, correctVal) {
  const a = toChoiceArray(studentVal);
  const b = toChoiceArray(correctVal);
  if (a.length === 0 || b.length === 0 || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * 버블 클릭 시 다음 답안 값 계산
 * - isMulti=true: 해당 번호를 배열에 추가/제거 (정렬 유지)
 * - isMulti=false: 단일 번호 선택 (toggleSingle=true이면 재클릭 시 해제)
 */
export function toggleChoiceInAnswer(currentVal, choiceNum, isMulti = false, toggleSingle = false) {
  const n = Number(choiceNum);
  if (!isMulti) {
    if (toggleSingle && Number(currentVal) === n && !Array.isArray(currentVal)) return null;
    return n;
  }
  const arr = toChoiceArray(currentVal);
  const exists = arr.includes(n);
  const next = exists ? arr.filter(x => x !== n) : [...arr, n].sort((a, b) => a - b);
  if (next.length === 0) return null;
  return next.length === 1 ? next[0] : next;
}

/**
 * 표시용 포맷터
 * - compact=false: "①, ③, ⑤"
 * - compact=true:  "①③⑤"
 */
export function formatChoiceLabel(val, compact = false) {
  const arr = toChoiceArray(val);
  if (arr.length === 0) return '-';
  return arr.map(choiceSymbol).join(compact ? '' : ', ');
}

/**
 * 빠른 정답/답안 문자열 파싱
 * - 공백/슬래시 구분이 있거나 10지선다/콤마(복수)가 포함된 경우: "3 1 1,3 10 5" -> 문항별 토큰 파싱
 * - 일반 3~9지선다 연속 숫자: "31425" -> 1글자씩 문항별 파싱
 */
export function parseQuickAnswersInput(rawStr, numQuestions, defaultChoices = 5, perQuestionChoices = {}) {
  const str = String(rawStr || '').trim();
  if (!str || !numQuestions) return {};

  const usesDelimited = /[\s,;/|]/.test(str) || defaultChoices >= 10 || Object.values(perQuestionChoices || {}).some(v => Number(v) >= 10);
  const next = {};

  if (usesDelimited) {
    // 공백, 줄바꿈, 슬래시, 세미콜론으로 문항 구분 (문항 내 복수 정답은 콤마 "1,3" 또는 "+" "1+3")
    const tokens = str.split(/[\s;/|]+/).filter(Boolean);
    tokens.slice(0, numQuestions).forEach((tok, idx) => {
      const qNum = idx + 1;
      const cap = clampChoiceCount(perQuestionChoices?.[qNum] || defaultChoices);
      const val = normalizeAnswerValue(tok, cap);
      if (val !== null) next[qNum] = val;
    });
    return next;
  }

  // 기존 연속 숫자 모드 (1~9)
  const digits = (str.match(/[1-9]/g) || []).map(Number);
  digits.slice(0, numQuestions).forEach((d, idx) => {
    const qNum = idx + 1;
    const cap = clampChoiceCount(perQuestionChoices?.[qNum] || defaultChoices);
    if (d >= 1 && d <= cap) next[qNum] = d;
  });
  return next;
}

/**
 * 정답 맵을 빠른 입력 문자열로 직렬화
 */
export function serializeQuickAnswersString(answersMap, numQuestions, defaultChoices = 5, perQuestionChoices = {}) {
  const hasMultiOrTen = defaultChoices >= 10
    || Object.values(perQuestionChoices || {}).some(v => Number(v) >= 10)
    || Object.values(answersMap || {}).some(v => Array.isArray(v) && v.length > 1 || Number(v) >= 10);

  const parts = [];
  for (let i = 1; i <= numQuestions; i++) {
    const arr = toChoiceArray(answersMap?.[i]);
    if (arr.length === 0) continue;
    parts.push(arr.join(','));
  }
  return parts.join(hasMultiOrTen ? ' ' : '');
}
