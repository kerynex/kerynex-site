import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createFileRegistry, fromBinary, fromJson, toJson } from "@bufbuild/protobuf";
import { FileDescriptorSetSchema } from "@bufbuild/protobuf/wkt";

const descriptor = JSON.parse(readFileSync("public/api-data/descriptor.json", "utf8"));
// Allow custom options in the descriptor. Parse examples strictly.
const registry = createFileRegistry(fromJson(FileDescriptorSetSchema, descriptor, { ignoreUnknownFields: true }));
const examples = {
  "agent/messages.mdx": Array(8).fill("SendMessageRequest"),
  "agent/quickstart.mdx": ["Update"],
  "agent/webhook.mdx": Array(5).fill("Update"),
  "agent/websocket.mdx": ["ClientFrame", "ServerFrame", "ClientFrame", "ServerFrame", "ServerFrame", "ServerFrame"],
  "concepts/contacts-and-groups.mdx": ["ListContactsRequest"],
  "concepts/error-codes.mdx": ["ConnectError"],
  "concepts/media-and-files.mdx": ["PrepareUploadRequest", "CompleteUploadRequest", "GetDownloadURLRequest"],
  "concepts/threads.mdx": ["SendMessageRequest", "GetThreadHistoryRequest", "MarkAsReadRequest"],
  "concepts/message-system.mdx": ["GetMessageHistoryRequest", "GetMessageHistoryRequest"],
  "concepts/sync.mdx": ["shared.v1.SnUpdate"],
};

function checkMessage(type, data, where) {
  if (type === "ConnectError") {
    assert.equal(data.code, "unauthenticated", where);
    assert.equal(data.message, "INVALID_TOKEN", where);
    const [detail] = data.details;
    assert.equal(detail.type, "shared.v1.ErrorDetail", where);
    const schema = registry.getMessage(detail.type);
    const decoded = toJson(schema, fromBinary(schema, Buffer.from(detail.value, "base64")));
    assert.deepEqual(decoded, { errorCode: 1001, errorName: data.message }, where);
    if (detail.debug) assert.deepEqual(detail.debug, decoded, where);
    return;
  }
  const schema = registry.getMessage(type.includes(".") ? type : "api.v1." + type);
  assert(schema, where + ": missing schema " + type);
  const message = fromJson(schema, data);
  function compare(input, output) {
    if (input && typeof input === "object") {
      for (const [key, value] of Object.entries(input)) compare(value, output?.[key]);
    } else if (output !== undefined) {
      assert.equal(input, output, where + ": use canonical Protobuf JSON");
    }
  }
  compare(data, toJson(schema, message));
  if (schema.name === "SendMessageRequest") {
    assert(message.clientMessageId > 0n && message.conversationId > 0n, where + ": missing message IDs");
    assert.equal(data.body.type, "MESSAGE_TYPE_" + message.body.content.case.toUpperCase(), where);
  }
}

export function checkExamples(page, source, methods) {
  const types = examples[page] ?? [];
  let json = 0, calls = 0;
  for (const [, lang, block] of source.matchAll(/^[ \t]*```(\w+).*\n([\s\S]*?)^[ \t]*```/gm)) {
    if (lang === "json") {
      assert(types[json], page + ": untyped JSON example");
      checkMessage(types[json], JSON.parse(block), page + " JSON " + (json + 1));
      json++;
    }
    if (lang !== "bash") continue;
    const commands = block.split(/^[ \t]*curl /m).slice(1);
    assert(commands.length, page + ": missing curl command");
    for (const command of commands) {
      const path = command.match(/^[^\n]*https:\/\/kerynex\.codectn\.com(\/api\.v1\.\w+\/\w+)\s+\\\n/)?.[1];
      const method = methods.get(path);
      assert(method, page + ": invalid curl URL");
      assert(command.includes('-H "Content-Type: application/json"'), path);
      assert(command.includes('-H "Connect-Protocol-Version: 1"'), path);
      const auth = command.match(/-H "Authorization: Bearer \$(\w+|\{\w+\})"/)?.[1]?.replace(/[{}]/g, "");
      if (method.options.skipAuth) assert.equal(auth, undefined, path);
      else {
        assert(["USER_TOKEN", "AGENT_TOKEN"].includes(auth), path);
        if (method.options.userOnly) assert.equal(auth, "USER_TOKEN", path);
        if (method.options.agentOnly) assert.equal(auth, "AGENT_TOKEN", path);
      }
      const payload = command.match(/-d '([^']+)'/)?.[1];
      assert(payload, path + ": missing JSON payload");
      checkMessage(method.inputType, JSON.parse(payload), path);
      calls++;
    }
  }
  assert.equal(json, types.length, page + ": missing JSON example");
  return { json, calls };
}
