const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** 目标元素正在接收文本输入时为 true，此时快捷键不应拦截按键。 */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  // jsdom 未实现 isContentEditable，用 contentEditable 属性兜底（真实浏览器两者一致）
  const editable =
    target.isContentEditable || target.contentEditable === "true";
  return TYPING_TAGS.has(target.tagName) || editable;
}

const SPACE_ACTIVATABLE_TAGS = new Set(["BUTTON", "A"]);

/** 目标元素可被空格激活（按钮/链接）时为 true，空格应让位给元素自身行为。 */
export function isSpaceActivatable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement && SPACE_ACTIVATABLE_TAGS.has(target.tagName)
  );
}
