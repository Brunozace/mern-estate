import User from "../models/user.model.js";
import bcryptjs from "bcryptjs";
import { errorHandler } from "../utils/error.js";
import jwt from "jsonwebtoken";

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

        const token = jwt.sign({ id: validUser._id }, process.env.JWT_SECRET);
        const { password: pass, ...rest } = validUser._doc;


        res.cookie("access_token", token, { httpOnly: true }).status(200).json(rest);


    } catch (error) {
        next(error);
    }

};

export const google = async (req, res, next) => {
    try {
        const incomingAvatar = req.body.photo || "";
        const user = await User.findOne({ email: req.body.email });
        if (user) {
            const updatedUser = await User.findByIdAndUpdate(
                user._id,
                {
                    $set: {
                        lastLoginAt: new Date(),
                        avatar: incomingAvatar || user.avatar,
                        username: user.username || req.body.name?.split(" ").join("").toLowerCase(),
                    },
                },
                { new: true }
            );

            const token = jwt.sign({ id: updatedUser._id }, process.env.JWT_SECRET);
            const { password, ...rest } = updatedUser._doc;
            return res.cookie("access_token", token, { httpOnly: true }).status(200).json(rest);
        } else {
            const generatedPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8);
            const hashedPassword = bcryptjs.hashSync(generatedPassword, 10);
            const newUser = new User({
                username: req.body.name.split(" ").join("").toLowerCase() + Math.random().toString(36).slice(-4),
                email: req.body.email,
                password: hashedPassword,
                avatar: incomingAvatar,
                lastLoginAt: new Date(),
            });

            await newUser.save();
            const token = jwt.sign({ id: newUser._id }, process.env.JWT_SECRET);
            const { password: pass, ...rest } = newUser._doc;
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
