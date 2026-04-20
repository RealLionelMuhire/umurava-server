import express from 'express';
import ImageKit from 'imagekit';
import cors from 'cors';
import mongoose from 'mongoose';
import Chat from './models/chat.js';
import UserChats from './models/userChats.js';
import { ClerkExpressRequireAuth } from '@clerk/clerk-sdk-node';

const port = process.env.PORT || 3000;
const app = express();

app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  }));


app.use(express.json());

const connect = async () => {
    try {
        await mongoose.connect(process.env.MONGO, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log("Connected to MongoDB");
    } catch (error) {
        console.log("Error connecting to MongoDB", error);
    }
}

const imagekit = new ImageKit({
    urlEndpoint: process.env.IMAGE_KIT_ENDPOINT,
    publicKey: process.env.IMAGE_KIT_PUBLIC_KEY,
    privateKey: process.env.IMAGE_KIT_PRIVATE_KEY
  });

app.get("/api/upload", (req, res) => {
    const result = imagekit.getAuthenticationParameters();
    res.send(result);
    });


app.post("/api/chats", 
    ClerkExpressRequireAuth(),
    async (req, res) => {
        if (!req.auth || !req.auth.userId) {
            console.log("No auth information found:", req.auth);
            return res.status(401).send("Unauthenticated!");
        }
        const userId = req.auth.userId
        const { text} = req.body
        // console.log(text)

        try{
            // Creating a new chat
            const newChat = new Chat({
                userId: userId,
                history: [
                    {
                        role: "user",
                        parts: [
                            {
                                text: text,
                            },
                        ],
                    },
                ],
            });

            const savedChat = await newChat.save();

            // Check if the user has chat
            const userChat = await UserChats.find({userId: userId});

            // If doesn't exist create a new chat and add the chats array

            if(userChat.length === 0){
                const newUserChat = new UserChats({
                    userId: userId,
                    chats: [
                        {
                            _id: savedChat._id,
                            title: text.substring(0, 40),
                        },
                    ],
                });

                await newUserChat.save();
            } else {
                // If exists, push the new chat to the chats array
                await UserChats.updateOne(
                    {userId: userId},
                    {
                        $push: {
                            chats: {
                                _id: savedChat._id,
                                title: text.substring(0, 40),
                            },
                        },
                    }
                );

                res.status(201).send(savedChat._id);
            }

        } catch(err){
            console.log(err)
            res.status(500).send("Error creating chat!")
        }
    });

    app.use((err, req, res, next) => {
        console.error(err.stack)
        res.status(401).send('Unauthenticated!')
      });


app.get("/api/userchats", ClerkExpressRequireAuth(), async (req, res) => {
    if (!req.auth || !req.auth.userId) {
        console.log("No auth information found:", req.auth);
        return res.status(401).send("Unauthenticated!");
    }

    const userId = req.auth.userId
    try {
        const userChats = await UserChats.find({ userId});
        res.status(200).send(userChats[0].chats);
    } catch (err) {
        console.log(err);
        res.status(500).send("Error fetching user chats!");
    }
});

app.get("/api/chats/:id", ClerkExpressRequireAuth(), async (req, res) => {

    const userId = req.auth.userId
    // console.log("Requested chat ID:", req.params.id);
    // console.log("Request data:", req.auth);
    try {
        const chat = await Chat.findOne({ _id:req.params.id, userId});
        res.status(200).send(chat);
    } catch (err) {
        console.log(err);
        res.status(500).send("Error fetching chat");
    }
});

app.put("/api/chats/:id", ClerkExpressRequireAuth(), async (req, res) => {
    const userId = req.auth.userId
    const {question, answer, img} = req.body;
    // console.log("Requested chat ID:", req.params.id);

    const newItems = [
        ...(question
        ? [{ role : "user", parts: [{ text: question}], ...(img && {img})}]
        : []),
        {role: "model", parts: [{text: answer}], ...(img && {img})},
    ];

    try {
        const updatedChat = await Chat.updateOne({ _id:req.params.id, userId}, {
            $push: {
                history: {
                    $each: newItems,
                },
            },
        });

        res.status(200).send(updatedChat);
    } catch (err) {
        console.error("Error updating chat:", err);
        res.status(500).send("Error adding conversation");
    }
});


app.listen(port, () => {
  connect();
    console.log(`Server is running on port ${port}`);
    });

