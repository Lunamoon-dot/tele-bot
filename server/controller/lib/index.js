import { handleMessage } from "./Telegram.js";

export async function handler(req, method){
  const {body} = req;
  if(body){
    const messageObj = body.message;
    await handleMessage(messageObj);
  }
  return;
}

