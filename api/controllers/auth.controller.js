import { randomBytes } from 'node:crypto';
import User from "../models/user.model.js";
import bcryptjs from "bcryptjs";
import { errorHandler } from "../utils/error.js";
import jwt from "jsonwebtoken";
import { verifyGoogleIdentity } from '../utils/googleIdentity.js';

export const signup = async (req, res, next) => {
    const { username, email, password, phone } = req.body;
    const hashedPassword = bcryptjs.hashSync(password, 10);
    const newUser = new User({ username, email, password: hashedPassword, phone });
    try {
        await newUser.save();
        res.status(201).json("User created successfully");
    } catch (error) {
        next(error);
    }

};


export const signin = async (req, res, next) => {
    const { email, password } = req.body;
    try {
        const validUser = await User.findOne({ email });
        if (!validUser) return next(errorHandler(404, "Usuario no encontrado"));
        const validPassword = bcryptjs.compareSync(password, validUser.password);
        if (!validPassword) return next(errorHandler(401, "Credenciales incorrectas"));

        await User.updateOne({ _id: validUser._id }, { $set: { lastLoginAt: new Date() } });

        const token = jwt.sign({ id: validUser._id }, process.env.JWT_SECRET, { audience: 'estate-user-v2', expiresIn: '7d' });
        const { password: pass, ...rest } = validUser._doc;


        res.cookie("access_token", token, { httpOnly: true }).status(200).json(rest);


    } catch (error) {
        next(error);
    }

};

export const google = async (req, res, next) => {
    try {
        const identity = await verifyGoogleIdentity(req.body?.idToken);
        if (!identity) return res.status(401).json({ success: false, message: 'Google identity could not be verified' });
        const user = await User.findOne({ googleUid: identity.uid });
        if (user) {
            const updatedUser = await User.findByIdAndUpdate(
                user._id,
                {
                    $set: {
                        lastLoginAt: new Date(),
                        avatar: identity.photo || user.avatar,
                    },
                },
                { new: true }
            );

            const token = jwt.sign({ id: updatedUser._id }, process.env.JWT_SECRET, { audience: 'estate-user-v2', expiresIn: '7d' });
            const { password, ...rest } = updatedUser._doc;
            return res.cookie("access_token", token, { httpOnly: true }).status(200).json(rest);
        } else {
            if (await User.exists({ email: identity.email })) {
                return res.status(409).json({ success: false, message: 'An account already uses this email. Sign in with its existing method.' });
            }
            const generatedPassword = randomBytes(32).toString('hex');
            const hashedPassword = bcryptjs.hashSync(generatedPassword, 10);
            const newUser = new User({
                username: (identity.name.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'googleuser') + Math.random().toString(36).slice(-6),
                email: identity.email,
                googleUid: identity.uid,
                password: hashedPassword,
                avatar: identity.photo,
                lastLoginAt: new Date(),
            });

            await newUser.save();
            const token = jwt.sign({ id: newUser._id }, process.env.JWT_SECRET, { audience: 'estate-user-v2', expiresIn: '7d' });
            const { password: pass, googleUid, ...rest } = newUser._doc;
            res.cookie("access_token", token, { httpOnly: true }).status(200).json(rest);
        }

    } catch (error) {
        next(error);
    }
};

export const signout = (req, res, next) => {
    try {
        res.clearCookie("access_token").status(200).json({ success: true, message: "Cerraste sesión" });
    } catch (error) {
        next(error);
    }
};
