import axios from "axios";

let warnedMissing = false;

function getBaseUrl() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    if (!warnedMissing) {
      warnedMissing = true;
      console.error(
        "Missing TELEGRAM_BOT_TOKEN — thêm vào server/.env (xem .env.example)"
      );
    }
    return "";
  }
  return `https://api.telegram.org/bot${token}`;
}

export function getAxiosInstance() {
  const BASE_URL = getBaseUrl();
  return {
    get(method, params) {
      if (!BASE_URL) {
        return Promise.reject(new Error("TELEGRAM_BOT_TOKEN is not set"));
      }
      return axios.get(`/${method}`, {
        baseURL: BASE_URL,
        params,
      });
    },
    post(method, data) {
      if (!BASE_URL) {
        return Promise.reject(new Error("TELEGRAM_BOT_TOKEN is not set"));
      }
      return axios({
        method: "post",
        baseURL: BASE_URL,
        url: `/${method}`,
        data,
      });
    },
  };
}
