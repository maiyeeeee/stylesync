const crypto = require("node:crypto")
const { Resend } = require("resend")

const OTP_EXPIRY_MINUTES = 5
const OTP_RESEND_SECONDS = 60
const OTP_MAX_ATTEMPTS = 5

function normalizeEmail(value) {
    return typeof value === "string"
        ? value.trim().toLowerCase()
        : ""
}

function generateOtp() {
    return crypto
        .randomInt(0, 1000000)
        .toString()
        .padStart(6, "0")
}

function generateChallengeId() {
    return crypto.randomBytes(32).toString("hex")
}

function hashOtp(challengeId, otp) {
    const secret = process.env.REGISTRATION_OTP_SECRET

    if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) {
        throw new Error(
            "Registration OTP secret is not configured."
        )
    }

    return crypto
        .createHmac("sha256", Buffer.from(secret, "hex"))
        .update(`${challengeId}:${otp}`)
        .digest("hex")
}

function hashValue(value) {
    return crypto
        .createHash("sha256")
        .update(value)
        .digest("hex")
}

function matchesOtp(challengeId, otp, storedHash) {
    if (
        typeof otp !== "string" ||
        !/^\d{6}$/.test(otp) ||
        typeof storedHash !== "string" ||
        !/^[a-f0-9]{64}$/i.test(storedHash)
    ) {
        return false
    }

    const submittedHash = hashOtp(challengeId, otp)

    return crypto.timingSafeEqual(
        Buffer.from(submittedHash, "hex"),
        Buffer.from(storedHash, "hex")
    )
}

async function sendRegistrationOtp(email, otp) {
    const apiKey = process.env.RESEND_API_KEY
    const from = process.env.RESEND_FROM

    if (!apiKey || !from) {
        throw new Error("Email service is not configured.")
    }

    if (!/^\d{6}$/.test(otp)) {
        throw new Error("Invalid verification code.")
    }

    const resend = new Resend(apiKey.trim())

    const result = await resend.emails.send({
        from: from.trim(),
        to: [email],

        subject: "Verify your Dahling’s Escape account",

        text: [
            "Welcome to Dahling’s Escape Salon & Spa!",
            "",
            `Your verification code is: ${otp}`,
            "",
            "This code expires in 5 minutes.",
            "Do not share this code with anyone.",
            "",
            "If you did not request this code, ignore this email.",
            "",
            "Dahling’s Escape Salon & Spa",
        ].join("\n"),

        html: `
        <div style="
            background:#f7f2fa;
            padding:32px 16px;
            font-family:Arial,sans-serif;
            color:#30213d;
        ">
            <div style="
                max-width:520px;
                margin:auto;
                background:#ffffff;
                border-radius:18px;
                overflow:hidden;
                border:1px solid #eadcf2;
            ">
                <div style="
                    background:#7e22ce;
                    padding:28px;
                    text-align:center;
                    color:#ffffff;
                ">
                    <h1 style="margin:0;font-size:25px;">
                        Dahling’s Escape
                    </h1>

                    <p style="letter-spacing:3px;font-size:11px;">
                        SALON &amp; SPA
                    </p>
                </div>

                <div style="padding:32px;text-align:center;">
                    <h2>Verify your email address</h2>

                    <p style="line-height:1.7;color:#65566e;">
                        Enter the verification code below
                        to continue your account registration.
                    </p>

                    <div style="
                        background:#f3e8ff;
                        border:1px solid #e9d5ff;
                        border-radius:12px;
                        padding:22px 10px;
                        margin:24px 0;
                        font-size:34px;
                        font-weight:bold;
                        letter-spacing:8px;
                        color:#7e22ce;
                    ">
                        ${otp}
                    </div>

                    <p>
                        This code expires in
                        <strong>5 minutes.</strong>
                    </p>

                    <p style="font-size:13px;color:#756780;">
                        For your security, do not share
                        this code with anyone.
                    </p>

                    <hr style="
                        border:0;
                        border-top:1px solid #eadcf2;
                        margin:24px 0;
                    " />

                    <p style="font-size:12px;color:#8a7c91;">
                        If you did not request this code,
                        you can safely ignore this email.
                    </p>
                </div>
            </div>

            <p style="
                text-align:center;
                color:#8a7c91;
                font-size:12px;
            ">
                InsightGlow · Dahling’s Escape Salon &amp; Spa
            </p>
        </div>
        `,
    })

    if (result?.error || !result?.data?.id) {
        throw new Error(
            "Unable to send verification email. Please try again."
        )
    }

    return true
}

module.exports = {
    OTP_EXPIRY_MINUTES,
    OTP_RESEND_SECONDS,
    OTP_MAX_ATTEMPTS,
    normalizeEmail,
    generateOtp,
    generateChallengeId,
    hashOtp,
    hashValue,
    matchesOtp,
    sendRegistrationOtp,
}
