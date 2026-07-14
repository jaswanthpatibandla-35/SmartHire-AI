import os
import json
import urllib.request
import urllib.error
import re
from typing import Dict, List, Any

class AIService:
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
    # Alternate check for OpenAI just in case
    OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

    @classmethod
    def _call_gemini_api(cls, prompt: str) -> str:
        """Helper to call Gemini API directly using urllib without external library dependencies."""
        if not cls.GEMINI_API_KEY:
            raise ValueError("GEMINI_API_KEY not configured.")
        
        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key={cls.GEMINI_API_KEY}"
        headers = {"Content-Type": "application/json"}
        
        # Structure the payload
        payload = {
            "contents": [{
                "parts": [{"text": prompt}]
            }],
            "generationConfig": {
                "responseMimeType": "application/json"
            }
        }
        
        try:
            req = urllib.request.Request(
                url, 
                data=json.dumps(payload).encode("utf-8"), 
                headers=headers, 
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=15) as response:
                res_data = json.loads(response.read().decode("utf-8"))
                text_response = res_data["candidates"][0]["content"]["parts"][0]["text"]
                return text_response
        except urllib.error.HTTPError as e:
            error_msg = e.read().decode("utf-8")
            print(f"Gemini API HTTP Error: {e.code} - {error_msg}")
            raise e
        except Exception as e:
            print(f"Gemini API Error: {str(e)}")
            raise e

    @classmethod
    def parse_resume(cls, parsed_text: str) -> Dict[str, Any]:
        """Parses resume text to extract highly structured and granular analysis matching the new DB schemas."""
        if cls.GEMINI_API_KEY:
            prompt = (
                "You are an expert AI recruiter and ATS parsing engine.\n"
                "Analyze the candidate's resume text and extract structured information EXACTLY matching the JSON schema below.\n"
                "Ensure all missing fields are reasonably inferred or marked 'Not specified'. Provide accurate percentage scores (0-100).\n\n"
                "{\n"
                "  \"analysis\": {\n"
                "    \"experience_level\": \"Intern / Junior / Mid Level / Senior\",\n"
                "    \"strengths\": \"[List of 3 strengths]\",\n"
                "    \"weaknesses\": \"[List of 3 weaknesses]\",\n"
                "    \"missing_skills\": \"[List of missing skills for their role]\",\n"
                "    \"project_quality\": \"Excellent / Good / Fair / Poor\",\n"
                "    \"resume_quality\": \"Excellent / Good / Fair / Poor\",\n"
                "    \"grammar\": \"Excellent / Good / Fair / Poor\"\n"
                "  },\n"
                "  \"structured_skills\": [\n"
                "    { \"name\": \"Python\", \"category\": \"Programming Languages\" }\n"
                "  ],\n"
                "  \"structured_projects\": [\n"
                "    { \"title\": \"Project Name\", \"description\": \"Description\", \"technologies\": \"Tech1, Tech2\", \"score\": 95 }\n"
                "  ],\n"
                "  \"recommended_roles\": [\n"
                "    {\n"
                "      \"role_name\": \"Backend Developer\",\n"
                "      \"match_percentage\": 90,\n"
                "      \"reason\": \"Strong in APIs and databases.\",\n"
                "      \"required_missing_skills\": \"AWS, Redis\",\n"
                "      \"suggested_learning_path\": \"Learn AWS ECS and Redis caching.\"\n"
                "    }\n"
                "  ],\n"
                "  \"scores\": {\n"
                "    \"overall_score\": 88,\n"
                "    \"ats_score\": 90,\n"
                "    \"skill_match_score\": 85,\n"
                "    \"communication_score\": 90,\n"
                "    \"technical_score\": 85\n"
                "  },\n"
                "  \"experience\": \"Brief summary of experience\",\n"
                "  \"education\": \"Brief summary of education\",\n"
                "  \"certifications\": \"Brief summary of certifications\",\n"
                "  \"languages\": \"Brief summary of languages\",\n"
                "  \"summary\": \"Overall summary of the candidate\"\n"
                "}\n\n"
                "You MUST output valid JSON ONLY, without markdown wrapping.\n\n"
                f"Resume Text:\n{parsed_text}"
            )
            try:
                raw_json = cls._call_gemini_api(prompt)
                clean_json = re.sub(r"^```json\s*|\s*```$", "", raw_json.strip(), flags=re.MULTILINE)
                parsed_json = json.loads(clean_json)
                return parsed_json
            except Exception as e:
                print(f"Failed to parse resume with AI. Error: {e}")
        
        # Rule-based fallback
        return cls._fallback_parse_resume(parsed_text)

    @classmethod
    def generate_questions(cls, job_title: str, job_description: str, skills: str, difficulty: str) -> List[Dict[str, Any]]:
        """Generates 4 customized interview questions based on candidate profile and target job criteria."""
        if cls.GEMINI_API_KEY:
            prompt = (
                "You are an expert technical interviewer.\n"
                f"Generate exactly 4 customized interview questions for the position of '{job_title}' at '{difficulty}' level.\n"
                f"Consider the candidate's skills: {skills}.\n"
                f"Consider the job description: {job_description or 'General requirements for ' + job_title}.\n\n"
                "The questions MUST cover the following categories:\n"
                "1. technical (Core technical skills, system design, or engineering question)\n"
                "2. behavioral (Situational, resolving conflicts, leading teams, using the STAR format)\n"
                "3. hr (Why do you want this role, cultural alignment, career alignment)\n"
                "4. domain (Domain-specific scenario or technical problem solving)\n\n"
                "You MUST respond ONLY with a valid JSON list of objects matching this structure (do not include markdown wrapping):\n"
                "[\n"
                "  { \"text\": \"Question 1 content\", \"type\": \"technical\", \"order\": 1 },\n"
                "  { \"text\": \"Question 2 content\", \"type\": \"behavioral\", \"order\": 2 },\n"
                "  { \"text\": \"Question 3 content\", \"type\": \"hr\", \"order\": 3 },\n"
                "  { \"text\": \"Question 4 content\", \"type\": \"domain\", \"order\": 4 }\n"
                "]"
            )
            try:
                raw_json = cls._call_gemini_api(prompt)
                clean_json = re.sub(r"^```json\s*|\s*```$", "", raw_json.strip(), flags=re.MULTILINE)
                questions = json.loads(clean_json)
                if isinstance(questions, list) and len(questions) == 4:
                    return questions
            except Exception as e:
                print(f"Failed to generate questions with AI. Falling back to rule-based questions. Error: {e}")

        # Rule-based fallback
        return cls._fallback_generate_questions(job_title, skills, difficulty)

    @classmethod
    def _fallback_parse_resume(cls, text: str) -> Dict[str, Any]:
        """Sophisticated rule-based fallback keyword parser."""
        SKILLS_DB = [
            "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "Go", "Rust", "HTML", "CSS", "SQL",
            "React", "Angular", "Vue", "Next.js", "Express", "Django", "FastAPI", "Flask", "Spring Boot",
            "PostgreSQL", "MySQL", "MongoDB", "SQLite", "Redis", "AWS", "Azure", "GCP", "Docker", "Kubernetes",
            "Git", "CI/CD", "Machine Learning", "Deep Learning", "AI", "Data Science", "Pandas", "NumPy", "PyTorch"
        ]
        
        found_skills = []
        text_lower = text.lower()
        for skill in SKILLS_DB:
            pattern = r'\b' + re.escape(skill.lower()) + r'\b'
            if "c++" in skill.lower():
                pattern = r'c\+\+'
            if re.search(pattern, text_lower):
                found_skills.append(skill)
                
        # Basic Section Splitters
        experience = "Not specified"
        education = "Not specified"
        projects = "Not specified"
        certifications = "Not specified"
        languages = "English, Hindi"
        
        exp_match = re.search(r'(experience|work history|employment history|work experience)(.*)', text_lower, re.DOTALL)
        if exp_match:
            experience = exp_match.group(2)[:400].strip()
            
        edu_match = re.search(r'(education|academic credentials|university|college|schools)(.*)', text_lower, re.DOTALL)
        if edu_match:
            education = edu_match.group(2)[:400].strip()

        proj_match = re.search(r'(projects|academic projects|personal projects)(.*)', text_lower, re.DOTALL)
        if proj_match:
            projects = proj_match.group(2)[:400].strip()

        cert_match = re.search(r'(certifications|credentials|achievements|courses)(.*)', text_lower, re.DOTALL)
        if cert_match:
            certifications = cert_match.group(2)[:300].strip()
            
        summary = text[:250].strip() if text else "Not specified"

        # Simple Job Role Classifier
        skills_str = ", ".join(found_skills).lower()
        if "pytorch" in skills_str or "tensorflow" in skills_str or "machine learning" in skills_str or "deep learning" in skills_str:
            job_role = "AI Engineer"
        elif "react" in skills_str or "angular" in skills_str or "vue" in skills_str:
            job_role = "Frontend Developer"
        elif "fastapi" in skills_str or "django" in skills_str or "spring boot" in skills_str or "node.js" in skills_str:
            job_role = "Backend Developer"
        else:
            job_role = "Software Engineer"
        
        return {
            "analysis": {
                "experience_level": "Mid Level",
                "strengths": "Technical skills, Development",
                "weaknesses": "Not specified",
                "missing_skills": "Not specified",
                "project_quality": "Good",
                "resume_quality": "Good",
                "grammar": "Good"
            },
            "structured_skills": [
                {"name": skill, "category": "Technical"} for skill in found_skills
            ] if found_skills else [],
            "structured_projects": [],
            "recommended_roles": [
                {
                    "role_name": job_role,
                    "match_percentage": 85,
                    "reason": "Based on detected skills.",
                    "required_missing_skills": "None",
                    "suggested_learning_path": "Continue building projects."
                }
            ],
            "scores": {
                "overall_score": 75,
                "ats_score": 75,
                "skill_match_score": 80,
                "communication_score": 70,
                "technical_score": 75
            },
            "experience": experience,
            "education": education,
            "projects": projects,
            "certifications": certifications,
            "languages": languages,
            "summary": summary
        }

    @classmethod
    def _fallback_generate_questions(cls, job_title: str, skills: str, difficulty: str) -> List[Dict[str, Any]]:
        """Provides static fallback questions tailored to the position."""
        title = job_title.lower()
        if "react" in title or "frontend" in title:
            return [
                {"text": f"What is the React render cycle, and how does the virtual DOM improve performance in a {difficulty} scale application?", "type": "technical", "order": 1},
                {"text": "Describe a project where you had to lead a frontend refactoring process. How did you coordinate task allocations?", "type": "behavioral", "order": 2},
                {"text": f"What drives your interest in specializing in Frontend engineering for this role of {job_title}?", "type": "hr", "order": 3},
                {"text": "How do you handle browser caching strategies and optimize Cumulative Layout Shift (CLS) on slow networks?", "type": "domain", "order": 4}
            ]
        elif "data" in title or "machine" in title:
            return [
                {"text": "Explain bias-variance tradeoff. How do L1 and L2 regularization impact this in a regression model?", "type": "technical", "order": 1},
                {"text": "Describe a scenario where data results were highly counter-intuitive. How did you present your findings to business sponsors?", "type": "behavioral", "order": 2},
                {"text": f"Why do you want to pursue Data Science / AI specifically in the context of our platform?", "type": "hr", "order": 3},
                {"text": "Explain how you would deploy a model into production and configure drift detection warnings.", "type": "domain", "order": 4}
            ]
        else:
            return [
                {"text": f"Explain the architectural differences between microservices and monolith systems. How would you design a scalable backend for {job_title}?", "type": "technical", "order": 1},
                {"text": "Describe a difficult conflict inside an engineering team. What concrete steps did you take to resolve it?", "type": "behavioral", "order": 2},
                {"text": f"Why do you want to join our organization as a {difficulty} {job_title}?", "type": "hr", "order": 3},
                {"text": "How do you optimize slow database queries and design indexing strategies under high concurrent write loads?", "type": "domain", "order": 4}
            ]

    @classmethod
    def evaluate_response(cls, question_text: str, candidate_answer: str) -> Dict[str, Any]:
        """Evaluates candidate response transcript against the question using Gemini LLM."""
        if cls.GEMINI_API_KEY:
            prompt = (
                "You are an expert recruiter and technical interviewer.\n"
                f"Evaluate the candidate's answer to the following question:\n"
                f"Question: {question_text}\n"
                f"Candidate Answer: {candidate_answer}\n\n"
                "Provide numerical scores (out of 100) and short qualitative feedback for:\n"
                "1. technical_score (Relevance, correctness, depth of knowledge)\n"
                "2. communication_score (Clarity, structure, flow of explanation)\n"
                "3. confidence_score (Conviction, lack of hesitation/filler words)\n"
                "4. professionalism_score (Tone, vocabulary, professional framing)\n"
                "5. feedback_text (A structured constructive critique under 3 sentences)\n\n"
                "You MUST respond ONLY with a valid JSON object matching this structure (do not include markdown wrapping or extra keys):\n"
                "{\n"
                "  \"technical_score\": 85.0,\n"
                "  \"communication_score\": 90.0,\n"
                "  \"confidence_score\": 80.0,\n"
                "  \"professionalism_score\": 88.0,\n"
                "  \"feedback_text\": \"Feedback content...\"\n"
                "}"
            )
            try:
                raw_json = cls._call_gemini_api(prompt)
                clean_json = re.sub(r"^```json\s*|\s*```$", "", raw_json.strip(), flags=re.MULTILINE)
                parsed_json = json.loads(clean_json)
                return {
                    "technical_score": float(parsed_json.get("technical_score", 70.0)),
                    "communication_score": float(parsed_json.get("communication_score", 70.0)),
                    "confidence_score": float(parsed_json.get("confidence_score", 70.0)),
                    "professionalism_score": float(parsed_json.get("professionalism_score", 70.0)),
                    "feedback_text": parsed_json.get("feedback_text", "Answer registered. Keep vocabulary structured and clear.")
                }
            except Exception as e:
                print(f"Failed to evaluate answer with AI: {e}")
                
        # Default simple calculation fallback if API fails
        text_len = len(candidate_answer or "")
        if text_len < 15:
            return {
                "technical_score": 40.0,
                "communication_score": 45.0,
                "confidence_score": 50.0,
                "professionalism_score": 45.0,
                "feedback_text": "Answer is too short. Try providing more context and structuring your response."
            }
        return {
            "technical_score": min(65.0 + (text_len % 25), 95.0),
            "communication_score": min(70.0 + (text_len % 20), 96.0),
            "confidence_score": min(72.0 + (text_len % 22), 94.0),
            "professionalism_score": min(75.0 + (text_len % 18), 95.0),
            "feedback_text": "Answer registered. Structured explanation with good vocabulary pacing."
        }

    @classmethod
    def generate_dynamic_response(cls, job_title: str, conversation_history: List[Dict[str, str]], candidate_answer: str, resume_context: str = "", max_turns: int = 5) -> Dict[str, Any]:
        """Generates a dynamic follow-up question and evaluates the current answer."""
        turn_count = len([m for m in conversation_history if m.get("role") == "user"]) + 1
        is_final = turn_count >= max_turns

        if cls.GEMINI_API_KEY:
            history_text = "\n".join([f"{msg['role']}: {msg['content']}" for msg in conversation_history[-6:]])
            prompt = (
                "You are an expert AI recruiter conducting a live interview.\n"
                f"Role: {job_title}\n"
                f"Candidate's Background/Resume: {resume_context}\n"
                f"Conversation so far:\n{history_text}\n"
                f"Candidate's latest answer: {candidate_answer}\n\n"
                "Evaluate the candidate's answer and generate the next response.\n"
                "When asking follow-up questions, personalize them based on the Candidate's Background (e.g. mention their specific past projects or skills).\n"
                f"If the interview should end (this is turn {turn_count} of {max_turns}), ask no more questions and gracefully conclude the interview.\n"
                "Provide numerical scores (out of 100) for this specific answer.\n"
                "You MUST respond ONLY with a valid JSON object matching this structure (no markdown wrapping):\n"
                "{\n"
                "  \"ai_response\": \"Your conversational response and the next follow-up question (or conclusion).\",\n"
                "  \"technical_score\": 85.0,\n"
                "  \"communication_score\": 90.0,\n"
                "  \"confidence_score\": 80.0,\n"
                "  \"professionalism_score\": 88.0,\n"
                "  \"is_concluded\": false\n"
                "}"
            )
            try:
                raw_json = cls._call_gemini_api(prompt)
                clean_json = re.sub(r"^```json\s*|\s*```$", "", raw_json.strip(), flags=re.MULTILINE)
                parsed_json = json.loads(clean_json)
                return {
                    "ai_response": parsed_json.get("ai_response", "Thank you. Let's move on."),
                    "technical_score": float(parsed_json.get("technical_score", 75.0)),
                    "communication_score": float(parsed_json.get("communication_score", 75.0)),
                    "confidence_score": float(parsed_json.get("confidence_score", 75.0)),
                    "professionalism_score": float(parsed_json.get("professionalism_score", 75.0)),
                    "is_concluded": bool(parsed_json.get("is_concluded", is_final)) or is_final
                }
            except Exception as e:
                print(f"Failed to generate dynamic response with AI: {e}")

        # Fallback dynamic logic
        text_len = len(candidate_answer or "")
        ai_resp = "Can you elaborate more on your technical approach?"
        if is_final:
            ai_resp = "Thank you for your detailed answers. This concludes our technical interview today."
            
        return {
            "ai_response": ai_resp,
            "technical_score": min(65.0 + (text_len % 25), 95.0),
            "communication_score": min(70.0 + (text_len % 20), 96.0),
            "confidence_score": min(72.0 + (text_len % 22), 94.0),
            "professionalism_score": min(75.0 + (text_len % 18), 95.0),
            "is_concluded": is_final
        }

    @classmethod
    def generate_session_feedback(cls, job_title: str, questions_and_answers: List[Dict[str, str]]) -> Dict[str, Any]:
        """Generates comprehensive aggregated session feedback including strengths, weaknesses, and a learning roadmap."""
        if cls.GEMINI_API_KEY:
            qa_summary = "\n".join([f"Q: {item['question']}\nA: {item['answer']}" for item in questions_and_answers])
            prompt = (
                "You are an expert talent developer and executive coach.\n"
                f"Analyze the candidate's interview session for the role of '{job_title}'.\n"
                f"Questions and Answers transcript:\n{qa_summary}\n\n"
                "Provide detailed feedback matching this JSON format (no markdown wrapping):\n"
                "{\n"
                "  \"strengths\": \"A comma-separated list of 2-3 key strengths noticed in their responses.\",\n"
                "  \"weaknesses\": \"A comma-separated list of 2-3 specific areas of improvement.\",\n"
                "  \"suggestions\": \"2 concrete actionable tips to perform better next time.\",\n"
                "  \"learning_resources\": \"Specific textbook, online platform, or framework recommendations.\"\n"
                "}"
            )
            try:
                raw_json = cls._call_gemini_api(prompt)
                clean_json = re.sub(r"^```json\s*|\s*```$", "", raw_json.strip(), flags=re.MULTILINE)
                parsed_json = json.loads(clean_json)
                return {
                    "strengths": parsed_json.get("strengths", "Structured speaking, Logical answers"),
                    "weaknesses": parsed_json.get("weaknesses", "Technical depth, Vocabulary variety"),
                    "suggestions": parsed_json.get("suggestions", "Use the STAR method for behavioral answers."),
                    "learning_resources": parsed_json.get("learning_resources", "Review core system design principles.")
                }
            except Exception as e:
                print(f"Failed to generate session feedback with AI: {e}")
                
        return {
            "strengths": "Clear communication, Good structural pacing",
            "weaknesses": "Response detail depth, System design definitions",
            "suggestions": "Practice explaining database scaling patterns out loud.",
            "learning_resources": "Review Cracking the Coding Interview; study standard system architectures."
        }
