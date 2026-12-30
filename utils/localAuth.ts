const LOCAL_AUTO_LOGIN_SKIP_KEY = "localAutoLoginSkipped";

export function markLocalAutoLoginSkipped() {
  sessionStorage.setItem(LOCAL_AUTO_LOGIN_SKIP_KEY, "1");
}

export function clearLocalAutoLoginSkip() {
  sessionStorage.removeItem(LOCAL_AUTO_LOGIN_SKIP_KEY);
}

export function shouldSkipLocalAutoLogin() {
  return sessionStorage.getItem(LOCAL_AUTO_LOGIN_SKIP_KEY) === "1";
}
