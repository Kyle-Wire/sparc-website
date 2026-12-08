import { test } from "node:test";
import assert from "node:assert/strict";
import { SIGNUP_BUSY, authErrorText } from "./auth-error";

test("a sign-up rate limit reads as plain words; every other message is unchanged", () => {
  assert.equal(authErrorText(new Error("email rate limit exceeded"), "signup"), SIGNUP_BUSY);
  assert.equal(authErrorText(new Error("Email Rate Limit Exceeded"), "signup"), SIGNUP_BUSY);
  assert.equal(authErrorText("over_email_send_rate_limit: rate limit", "signup"), SIGNUP_BUSY);
  assert.equal(authErrorText(new Error("User already registered"), "signup"), "User already registered");
  assert.equal(authErrorText(new Error("Request rate limit reached"), "signin"), "Request rate limit reached", "the sign-up wording is for sign-up only");
  assert.equal(authErrorText(new Error("Invalid login credentials"), "signin"), "Invalid login credentials");
});
