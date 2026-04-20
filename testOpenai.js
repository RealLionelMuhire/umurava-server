#!/usr/bin/env node
import { Configuration, OpenAIApi } from "openai";

const configuration = new Configuration({
  apiKey: "your-api-key",
});

const openai = new OpenAIApi(configuration);

async function test() {
  const response = await openai.createCompletion({
    model: "text-davinci-003",
    prompt: "Say hello!",
  });
  console.log(response.data.choices[0].text);
}

test();
