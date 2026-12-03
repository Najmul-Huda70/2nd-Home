import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockPrisma = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  emailOtp: {
    deleteMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
  },
}));

const mockSendMail = vi.hoisted(() => vi.fn());
const mockCreateTransport = vi.hoisted(() =>
  vi.fn(() => ({
    sendMail: mockSendMail,
  }))
);

vi.mock("../lib/prisma.js", () => ({ default: mockPrisma }));
vi.mock("nodemailer", () => ({
  default: { createTransport: mockCreateTransport },
}));

import { requestEmailOtp, verifyEmailOtp } from "./email.service.js";

describe("email.service", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SMTP_HOST = "smtp.gmail.com";
    process.env.SMTP_PORT = "587";
    process.env.SMTP_USER = "sender@gmail.com";
    process.env.SMTP_PASS = "app-pass";
    process.env.SMTP_FROM = "sender@gmail.com";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("rejects OTP request if active APPROVED user already owns email", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: "u1", status: "APPROVED" });

    await expect(requestEmailOtp("Arif@Mess.com")).rejects.toThrow(
      "An account with this email already exists"
    );
  });

  it("allows REMOVED user to request OTP and sends 6-digit email via nodemailer", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: "u1", status: "REMOVED" });
    mockPrisma.emailOtp.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.emailOtp.create.mockResolvedValue({ id: "otp-1" });
    mockSendMail.mockResolvedValue({ messageId: "msg-1" });

    const res = await requestEmailOtp("Arif@Mess.com");

    expect(res.email).toBe("arif@mess.com");
    expect(mockPrisma.emailOtp.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        email: "arif@mess.com",
        code: expect.stringMatching(/^\d{6}$/),
      }),
    });
    expect(mockCreateTransport).toHaveBeenCalledTimes(1);
    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "arif@mess.com",
        subject: "Verify your email address",
      })
    );
  });

  it("throws 500 when SMTP env variables are missing", async () => {
    delete process.env.SMTP_HOST;
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.emailOtp.deleteMany.mockResolvedValue({ count: 0 });
    mockPrisma.emailOtp.create.mockResolvedValue({ id: "otp-1" });

    await expect(requestEmailOtp("new@mess.com")).rejects.toThrow(
      "Email service is not configured"
    );
  });

  it("verifyEmailOtp throws 400 on invalid/expired code and marks valid code verified", async () => {
    mockPrisma.emailOtp.findFirst.mockResolvedValueOnce(null);
    await expect(verifyEmailOtp("arif@mess.com", "000000")).rejects.toThrow(
      "Invalid or expired email verification code"
    );

    mockPrisma.emailOtp.findFirst.mockResolvedValueOnce({ id: "otp-1" });
    mockPrisma.emailOtp.update.mockResolvedValueOnce({ id: "otp-1", verified: true });

    await verifyEmailOtp("arif@mess.com", "123456");

    expect(mockPrisma.emailOtp.update).toHaveBeenCalledWith({
      where: { id: "otp-1" },
      data: { verified: true },
    });
  });
});
