import { test } from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.js";

test("limitele inițierii sunt separate pentru IP și adresă și se pot configura", () => {
  const values = {
    DATABASE_URL: "mysql://127.0.0.1/ubook_test",
    APP_ORIGIN: "https://exemplu.test",
    INSTITUTIONAL_DOMAINS: "exemplu.test",
    SESSION_SECRET: "cheie-sintetica-pentru-testarea-unitara",
    MAIL_HOST: "127.0.0.1",
    MAIL_FROM: "ubook@exemplu.test",
    REGISTRATION_IP_LIMIT: undefined,
    REGISTRATION_ADDRESS_LIMIT: undefined,
  };
  const old = Object.fromEntries(Object.keys(values).map(name => [name, process.env[name]]));
  function setEnv(entries: typeof values | typeof old) {
    for (const [name, value] of Object.entries(entries)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
  try {
    setEnv(values);
    let config = loadConfig();
    assert.equal(config.registrationIpLimit, 20);
    assert.equal(config.registrationAddressLimit, 3);

    process.env.REGISTRATION_IP_LIMIT = "12";
    process.env.REGISTRATION_ADDRESS_LIMIT = "2";
    config = loadConfig();
    assert.equal(config.registrationIpLimit, 12);
    assert.equal(config.registrationAddressLimit, 2);

    process.env.REGISTRATION_ADDRESS_LIMIT = "0";
    assert.throws(loadConfig, /REGISTRATION_ADDRESS_LIMIT/);
  } finally {
    setEnv(old);
  }
});
