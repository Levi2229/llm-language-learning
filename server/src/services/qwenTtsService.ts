import { Client } from "@gradio/client";

const DEFAULT_BASE = "http://127.0.0.1:8000";

function baseUrl(): string {
  return (process.env.QWEN_TTS_BASE_URL ?? DEFAULT_BASE).replace(/\/$/, "");
}

let clientLoading: Promise<Client> | null = null;

async function getClient(): Promise<Client> {
  if (!clientLoading) {
    clientLoading = Client.connect(baseUrl());
  }
  try {
    return await clientLoading;
  } catch (e) {
    clientLoading = null;
    throw e;
  }
}

export type QwenTtsSynthesizeInput = {
  text: string;
  lang_disp?: string;
  spk_disp?: string;
  instruct?: string;
};

async function fetchAudioBytes(url: string): Promise<{ buffer: Buffer; contentType: string }> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`QWEN_TTS_FETCH_${res.status}`);
  }
  const ct = res.headers.get("content-type") ?? "application/octet-stream";
  const ab = await res.arrayBuffer();
  return { buffer: Buffer.from(ab), contentType: ct };
}

async function audioPayloadToBuffer(client: Client, audio: unknown): Promise<{ buffer: Buffer; contentType: string }> {
  if (audio == null) {
    throw new Error("QWEN_TTS_NO_AUDIO");
  }

  const root = client.config?.root ?? baseUrl();
  const apiPrefix = client.api_prefix ?? "";

  if (typeof audio === "string") {
    const u = audio.startsWith("http://") || audio.startsWith("https://") ? audio : `${root}${apiPrefix}/file=${encodeURIComponent(audio)}`;
    return fetchAudioBytes(u);
  }

  if (typeof audio === "object") {
    const o = audio as Record<string, unknown>;
    if (typeof o.url === "string" && o.url.length > 0) {
      return fetchAudioBytes(o.url);
    }
    if (typeof o.path === "string" && o.path.length > 0) {
      const p = o.path;
      if (p.startsWith("http://") || p.startsWith("https://")) {
        return fetchAudioBytes(p);
      }
      return fetchAudioBytes(`${root}${apiPrefix}/file=${encodeURIComponent(p)}`);
    }
    if (typeof o.data === "string" && o.data.startsWith("data:")) {
      const comma = o.data.indexOf(",");
      if (comma > 0) {
        const b64 = o.data.slice(comma + 1);
        const header = o.data.slice(0, comma);
        const mimeMatch = /^data:([^;]+)/.exec(header);
        const contentType = mimeMatch?.[1] ?? "audio/wav";
        return { buffer: Buffer.from(b64, "base64"), contentType };
      }
    }
  }

  throw new Error("QWEN_TTS_UNRECOGNIZED_AUDIO");
}

export async function synthesizeQwenTts(input: QwenTtsSynthesizeInput): Promise<{ buffer: Buffer; contentType: string }> {
  const text = input.text.trim();
  if (!text) {
    throw new Error("QWEN_TTS_EMPTY_TEXT");
  }

  const lang_disp = input.lang_disp ?? process.env.QWEN_TTS_LANG_DISP ?? "Auto";
  const spk_disp = input.spk_disp ?? process.env.QWEN_TTS_SPK_DISP ?? "Serena";
  const instruct = (input.instruct ?? process.env.QWEN_TTS_INSTRUCT ?? text).trim() || text;

  const client = await getClient();
  const result = await client.predict("/run_instruct", {
    text,
    lang_disp,
    spk_disp,
    instruct,
  });

  const row = result.data as unknown;
  if (!Array.isArray(row) || row.length < 1) {
    throw new Error("QWEN_TTS_BAD_RESPONSE");
  }

  return audioPayloadToBuffer(client, row[0]);
}
