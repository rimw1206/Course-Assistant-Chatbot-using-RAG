const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const User = require("../models/User");
const Whitelist = require("../models/Whitelist");
const resolveEnrollments = require("../utils/resolveEnrollments");

passport.serializeUser((user, done) => done(null, user.id));

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

passport.use(
  "google",
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: `${process.env.BACKEND_URL || "http://localhost:5000"}/api/auth/google/callback`,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase();
        if (!email) return done(null, false, { message: "no_email" });

        const adminEmails = (process.env.ADMIN_EMAILS || "")
          .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

        if (adminEmails.includes(email)) {
          const admin = await User.findOneAndUpdate(
            { email },
            { googleId: profile.id, name: profile.displayName, avatar: profile.photos?.[0]?.value || null, role: "admin", isActive: true },
            { upsert: true, returnDocument: "after" }
          );
          return done(null, admin);
        }

        const entry = await Whitelist.findOne({ email, isActive: true });
        if (!entry) return done(null, false, { message: "not_in_whitelist" });

        const user = await User.findOneAndUpdate(
          { email },
          { googleId: profile.id, name: profile.displayName, avatar: profile.photos?.[0]?.value || null, role: entry.role, isActive: true },
          { upsert: true, returnDocument: "after" }
        );
        await resolveEnrollments(user); // điền userId cho các record đã có email
        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

passport.use(
  "google-admin",
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL:
        process.env.ADMIN_GOOGLE_CALLBACK_URL ||
        `${process.env.BACKEND_URL || "http://localhost:5000"}/api/admin/auth/google/callback`,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value?.toLowerCase();
        if (!email) return done(null, false, { message: "no_email" });

        const adminEmails = (process.env.ADMIN_EMAILS || "")
          .split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);

        if (!adminEmails.includes(email)) {
          return done(null, false, { message: "not_admin" });
        }

        // Dùng findOne + save thay vì findOneAndUpdate để tránh bug deprecated
        let admin = await User.findOne({ email });
        if (!admin) {
          admin = new User({
            email,
            googleId: profile.id,
            name: profile.displayName,
            avatar: profile.photos?.[0]?.value || null,
            role: "admin",
            isActive: true,
          });
        } else {
          admin.googleId = profile.id;
          admin.name = profile.displayName;
          admin.avatar = profile.photos?.[0]?.value || null;
          admin.role = "admin";
          admin.isActive = true;
        }
        await admin.save();

        console.log("✅ Admin login success:", admin.email, admin.role);
        return done(null, admin);
      } catch (err) {
        console.error("❌ Admin login error:", err);
        return done(err, null);
      }
    }
  )
);

module.exports = passport;