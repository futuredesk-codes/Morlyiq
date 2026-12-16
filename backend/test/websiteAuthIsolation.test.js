import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { signClientToken } from "../src/middlewares/client/auth/clientAuth.js";
import { signWebsiteToken } from "../src/middlewares/website/websiteAuth.js";
import { WebsiteUser } from "../src/models/website/WebsiteUser.js";
import { ClientUser } from "../src/models/client/ClientUser.js";
import { AdminUser } from "../src/models/admin/AdminUser.js";

test("website users have a collection separate from client and admin users", () => {
  assert.equal(WebsiteUser.collection.collectionName, "website_users");
  assert.notEqual(WebsiteUser.collection.collectionName, ClientUser.collection.collectionName);
  assert.notEqual(WebsiteUser.collection.collectionName, AdminUser.collection.collectionName);
});

test("website and client tokens remain isolated even when the signing secret is shared", () => {
  const previous = {
    generic: process.env.JWT_SECRET,
    client: process.env.CLIENT_JWT_SECRET,
    website: process.env.WEBSITE_JWT_SECRET,
  };
  process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-characters";
  delete process.env.CLIENT_JWT_SECRET;
  delete process.env.WEBSITE_JWT_SECRET;

  try {
    const identity = { id: "507f1f77bcf86cd799439011" };
    const sessionId = "507f191e810c19729de860ea";
    const websiteToken = signWebsiteToken(identity, sessionId);
    const clientToken = signClientToken(identity, sessionId);

    assert.equal(jwt.verify(websiteToken, process.env.JWT_SECRET, { audience: "website" }).sub, identity.id);
    assert.equal(jwt.verify(clientToken, process.env.JWT_SECRET, { audience: "client-panel" }).sub, identity.id);
    assert.throws(() => jwt.verify(websiteToken, process.env.JWT_SECRET, { audience: "client-panel" }));
    assert.throws(() => jwt.verify(clientToken, process.env.JWT_SECRET, { audience: "website" }));
  } finally {
    if (previous.generic === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previous.generic;
    if (previous.client === undefined) delete process.env.CLIENT_JWT_SECRET; else process.env.CLIENT_JWT_SECRET = previous.client;
    if (previous.website === undefined) delete process.env.WEBSITE_JWT_SECRET; else process.env.WEBSITE_JWT_SECRET = previous.website;
  }
});
