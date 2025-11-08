// import express from "express";
// import cors from "cors";
// import axios from "axios";
// import dotenv from "dotenv";
// dotenv.config();

// const app = express();
// app.use(cors());
// app.use(express.json());

// process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0"; // 👈 Important for local Windows fix

// app.post("/api/explain", async (req, res) => {
//   const { text } = req.body;
//   console.log("🧾 Received text:", text);

//   try {
//     const response = await axios.post(
//       "https://api-inference.huggingface.co/models/google/flan-t5-base",
//       { inputs: `Explain this prescription like I'm 5 years old:\n${text}` },
//       {
//         headers: {
//           Authorization: `Bearer ${process.env.HF_API_KEY}`,
//           "Content-Type": "application/json",
//         },
//       }
//     );

//     const explanation =
//       response.data?.[0]?.generated_text || "Sorry, couldn’t generate explanation.";
//     res.json({ explanation });
//   } catch (error) {
//     console.error("❌ Hugging Face Error:", error.message);
//     res.status(500).json({ error: "Failed to connect to Hugging Face API." });
//   }
// });

// app.listen(5000, () => console.log("🚀 Server running on http://localhost:5000"));

import express from "express";
import cors from "cors";
import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

console.log("🔑 API Key Check:", {
  hasHuggingFaceKey: !!process.env.HF_API_KEY,
  huggingFaceKeyLength: process.env.HF_API_KEY ? process.env.HF_API_KEY.length : 0,
  hasGeminiKey: !!process.env.GEMINI_API_KEY
});

app.post("/api/explain", async (req, res) => {
  const { text } = req.body;
  console.log("🧾 Received text:", text);

  // Check if text is valid
  if (!text || text === "Extracting text... please wait.") {
    return res.status(400).json({ 
      error: "No prescription text received",
      message: "Please make sure you've selected a prescription image or entered text to analyze."
    });
  }

  if (!process.env.HF_API_KEY) {
    return res.status(500).json({ 
      error: "API configuration error",
      solution: "Please check your Hugging Face API key in the .env file"
    });
  }

  try {
    console.log("🤖 Calling Hugging Face API...");
    
    // Use a model that definitely works for text generation
    const response = await axios.post(
      "https://api-inference.huggingface.co/models/google/flan-t5-large", // Working model
      { 
        inputs: `Explain this medical prescription in simple terms for a patient: ${text}. Keep it under 150 words.`,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.HF_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 45000 // 45 seconds for model loading
      }
    );

    console.log("✅ Hugging Face Response:", JSON.stringify(response.data, null, 2));

    let explanation;
    if (response.data && response.data[0] && response.data[0].generated_text) {
      explanation = response.data[0].generated_text;
    } else if (response.data && response.data.generated_text) {
      explanation = response.data.generated_text;
    } else {
      // Fallback explanation
      explanation = generateFallbackExplanation(text);
    }

    // Clean and format the explanation
    explanation = cleanExplanation(explanation);
    
    console.log("📝 Final explanation:", explanation);
    res.json({ explanation });
    
  } catch (error) {
    console.error("❌ API Error:", error.response?.data || error.message);
    
    if (error.response?.status === 404) {
      // Try an alternative model
      console.log("🔄 Model not found, trying alternative...");
      await tryAlternativeModel(text, res);
    } else if (error.response?.status === 503) {
      res.status(500).json({ 
        error: "AI model is starting up",
        explanation: generateFallbackExplanation(text),
        note: "This is a general explanation. The AI model is loading and will be ready in 20-30 seconds. Please try again shortly."
      });
    } else {
      // Return fallback explanation
      const fallbackExplanation = generateFallbackExplanation(text);
      res.json({ 
        explanation: fallbackExplanation,
        note: "This is a general explanation as the AI service is temporarily unavailable."
      });
    }
  }
});

// Function to try alternative models
async function tryAlternativeModel(text, res) {
  try {
    const alternativeModels = [
      "facebook/blenderbot-400M-distill",
      "microsoft/DialoGPT-small",
      "EleutherAI/gpt-neo-1.3B"
    ];

    for (const model of alternativeModels) {
      try {
        console.log(`🔄 Trying model: ${model}`);
        const response = await axios.post(
          `https://api-inference.huggingface.co/models/${model}`,
          { 
            inputs: `Explain this medical prescription simply: ${text}`,
            parameters: {
              max_length: 200,
              temperature: 0.7
            }
          },
          {
            headers: {
              Authorization: `Bearer ${process.env.HF_API_KEY}`,
            },
            timeout: 30000
          }
        );

        if (response.data && (response.data[0]?.generated_text || response.data.generated_text)) {
          const explanation = response.data[0]?.generated_text || response.data.generated_text;
          console.log(`✅ Success with model: ${model}`);
          return res.json({ explanation: cleanExplanation(explanation) });
        }
      } catch (modelError) {
        console.log(`❌ Model ${model} failed:`, modelError.message);
        continue;
      }
    }

    // If all models fail, return fallback
    throw new Error("All models failed");

  } catch (error) {
    const fallbackExplanation = generateFallbackExplanation(text);
    res.json({ 
      explanation: fallbackExplanation,
      note: "This is a general explanation based on common medical knowledge."
    });
  }
}

// Generate a sensible fallback explanation
function generateFallbackExplanation(text) {
  const lowerText = text.toLowerCase();
  
  if (lowerText.includes('stomach') && lowerText.includes('ulcer')) {
    return "This prescription is for stomach ulcer treatment. Stomach ulcers are sores in the stomach lining. The treatment likely includes antibiotics to fight infection and other medications to reduce stomach acid and protect the lining. Always take the full course of antibiotics and follow your doctor's instructions about timing with meals.";
  } else if (lowerText.includes('antibiotic')) {
    return "This prescription contains antibiotics to fight bacterial infections. It's important to take the full course exactly as prescribed, even if you start feeling better. This ensures the infection is completely cleared and prevents antibiotic resistance.";
  } else if (lowerText.includes('pain') || lowerText.includes('ache')) {
    return "This appears to be a prescription for pain management. The medication helps relieve discomfort and should be taken as directed by your doctor. Follow the dosage instructions carefully and don't exceed the recommended amount.";
  } else {
    return "This prescription contains medication prescribed by your doctor. Follow the dosage instructions carefully, take it as directed with regards to food, and complete the full course of treatment. Contact your doctor if you experience any unusual side effects.";
  }
}

// Clean and format the explanation
function cleanExplanation(text) {
  if (!text) return generateFallbackExplanation("");
  
  return text
    .replace(/<\|.*?\|>/g, '') // Remove special tokens
    .replace(/\n+/g, ' ')      // Replace newlines with spaces
    .replace(/\s+/g, ' ')      // Collapse multiple spaces
    .trim()
    .replace(/^"|"$/g, '');    // Remove surrounding quotes
}

// Test endpoint to check available models
app.get("/api/models", async (req, res) => {
  try {
    const response = await axios.get(
      "https://api-inference.huggingface.co/models",
      {
        headers: {
          Authorization: `Bearer ${process.env.HF_API_KEY}`
        }
      }
    );
    res.json({ 
      status: "Success",
      models_count: response.data.length
    });
  } catch (error) {
    res.status(500).json({
      status: "Failed to fetch models",
      error: error.message
    });
  }
});

app.get("/", (req, res) => {
  res.json({ 
    message: "MyDrugPaddi API is running!",
    status: "Ready to explain prescriptions",
    endpoints: {
      explain: "POST /api/explain",
      test: "GET /api/models"
    }
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:5000`);
  console.log(`🔑 Hugging Face Key: ${process.env.HF_API_KEY ? 'Present' : 'MISSING!'}`);
});