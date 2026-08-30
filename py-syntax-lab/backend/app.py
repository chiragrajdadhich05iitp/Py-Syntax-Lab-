import ast
import dis
import hashlib
import io
import json
import os
import subprocess
import sys
import tempfile
import time
import tokenize
from datetime import datetime
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from google import genai

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(CURRENT_DIR, '..', 'frontend'))

if not os.path.exists(FRONTEND_DIR):
    FRONTEND_DIR = os.path.abspath(os.path.join(CURRENT_DIR, 'frontend'))

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
CORS(app)

api_key = os.environ.get("GEMINI_API_KEY", "")
client = genai.Client(api_key=api_key) if api_key and api_key != "YOUR_API_KEY" else None

# --- SERVE FRONTEND (Prevents 404 Error on Render) ---
@app.route('/')
def serve_index():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    if os.path.exists(os.path.join(FRONTEND_DIR, path)):
        return send_from_directory(FRONTEND_DIR, path)
    return send_from_directory(FRONTEND_DIR, 'index.html')

# In-Memory Users Database
USERS_DB = {
    "chirag@iitp.ac.in": {
        "username": "chiragrajdadhich05iitp",
        "password_hash": hashlib.sha256("password123".encode()).hexdigest(),
        "rank": "4,81,455",
        "coins": 550,
        "streak": 7,
        "solved": 307
    }
}

CHAT_ROOMS = {
    "general-algorithms": [
        {"id": 1, "user": "chiragrajdadhich05iitp", "avatar": "AstroDev", "rank": "Diamond", "text": "Two Sum optimized via single-pass hashmap achieved 12ms runtime!", "time": "18:42", "reactions": {"🔥": 4, "🚀": 2}},
        {"id": 2, "user": "QuantumCoder", "avatar": "QuantumCoder", "rank": "Master", "text": "Consider integer overflow limits when working on Palindrome Number.", "time": "18:45", "reactions": {"👍": 5}}
    ],
    "faang-interview-prep": [
        {"id": 1, "user": "SigmaArchitect", "avatar": "Sigma", "rank": "Grandmaster", "text": "Google onsite round asked variation of Longest Substring with at most K distinct characters.", "time": "17:15", "reactions": {"💡": 8, "🎯": 3}}
    ],
    "system-design": [
        {"id": 1, "user": "CloudMarshal", "avatar": "Marshal", "rank": "Challenger", "text": "Use Redis Pub/Sub combined with WebSockets for ephemeral real-time chat sync.", "time": "16:20", "reactions": {"🧠": 6}}
    ],
    "project-collab": [
        {"id": 1, "user": "NeoMatrix", "avatar": "Neo", "rank": "Platinum", "text": "Looking for 1 partner for real-time multiplayer code sharing module.", "time": "19:02", "reactions": {"🤝": 3}}
    ]
}

PROBLEMS = {
    "two-sum": {
        "id": 1,
        "title": "1. Two Sum",
        "difficulty": "Easy",
        "tags": ["Array", "Hash Table", "Two Pointers"],
        "coins": 50,
        "exp": 100,
        "description": "Given an array of integers <code>nums</code> and an integer <code>target</code>, return <i>indices of the two numbers such that they add up to <code>target</code></i>.<br><br>You may assume that each input would have <b>exactly one solution</b>, and you may not use the same element twice.",
        "examples": [
            {"input": "nums = [2,7,11,15], target = 9", "output": "[0, 1]", "explanation": "Because nums[0] + nums[1] == 9, we return [0, 1]."},
            {"input": "nums = [3,2,4], target = 6", "output": "[1, 2]", "explanation": "Because nums[1] + nums[2] == 6, we return [1, 2]."}
        ],
        "constraints": ["2 <= nums.length <= 10^4", "-10^9 <= nums[i] <= 10^9", "-10^9 <= target <= 10^9"],
        "templates": {
            "python": "class Solution:\n    def twoSum(self, nums: list[int], target: int) -> list[int]:\n        seen = {}\n        for i, n in enumerate(nums):\n            diff = target - n\n            if diff in seen:\n                return [seen[diff], i]\n            seen[n] = i\n        return []\n",
            "javascript": "var twoSum = function(nums, target) {\n    const map = new Map();\n    for (let i = 0; i < nums.length; i++) {\n        const diff = target - nums[i];\n        if (map.has(diff)) return [map.get(diff), i];\n        map.set(nums[i], i);\n    }\n    return [];\n};\n",
            "cpp": "#include <vector>\n#include <unordered_map>\n\nclass Solution {\npublic:\n    std::vector<int> twoSum(std::vector<int>& nums, int target) {\n        std::unordered_map<int, int> seen;\n        for (int i = 0; i < nums.size(); ++i) {\n            int diff = target - nums[i];\n            if (seen.count(diff)) return {seen[diff], i};\n            seen[nums[i]] = i;\n        }\n        return {};\n    }\n};\n"
        },
        "testcases": [
            {"nums": [2, 7, 11, 15], "target": 9, "expected": [0, 1]},
            {"nums": [3, 2, 4], "target": 6, "expected": [1, 2]},
            {"nums": [3, 3], "target": 6, "expected": [0, 1]},
            {"nums": [1, 5, 8, 12, 14], "target": 22, "expected": [2, 4]}
        ]
    },
    "palindrome-number": {
        "id": 9,
        "title": "9. Palindrome Number",
        "difficulty": "Easy",
        "tags": ["Math", "Two Pointers"],
        "coins": 40,
        "exp": 80,
        "description": "Given an integer <code>x</code>, return <code>true</code> if <code>x</code> is a <b>palindrome</b>, and <code>false</code> otherwise.",
        "examples": [
            {"input": "x = 121", "output": "true", "explanation": "121 reads as 121 from left to right and from right to left."},
            {"input": "x = -121", "output": "false", "explanation": "From left to right, it reads -121."}
        ],
        "constraints": ["-2^31 <= x <= 2^31 - 1"],
        "templates": {
            "python": "class Solution:\n    def isPalindrome(self, x: int) -> bool:\n        if x < 0:\n            return False\n        s = str(x)\n        return s == s[::-1]\n",
            "javascript": "var isPalindrome = function(x) {\n    if (x < 0) return false;\n    const s = x.toString();\n    return s === s.split('').reverse().join('');\n};\n",
            "cpp": "class Solution {\npublic:\n    bool isPalindrome(int x) {\n        if (x < 0) return false;\n        long long rev = 0, temp = x;\n        while (temp > 0) {\n            rev = rev * 10 + (temp % 10);\n            temp /= 10;\n        }\n        return rev == x;\n    }\n};\n"
        },
        "testcases": [
            {"x": 121, "expected": True},
            {"x": -121, "expected": False},
            {"x": 10, "expected": False},
            {"x": 12321, "expected": True}
        ]
    },
    "valid-parentheses": {
        "id": 20,
        "title": "20. Valid Parentheses",
        "difficulty": "Easy",
        "tags": ["String", "Stack"],
        "coins": 60,
        "exp": 120,
        "description": "Given a string <code>s</code> containing just characters <code>'('</code>, <code>')'</code>, <code>'{'</code>, <code>'}'</code>, <code>'['</code> and <code>']'</code>, determine if valid.",
        "examples": [
            {"input": 's = "()[]{}"', "output": "true", "explanation": ""}
        ],
        "constraints": ["1 <= s.length <= 10^4"],
        "templates": {
            "python": "class Solution:\n    def isValid(self, s: str) -> bool:\n        stack = []\n        mapping = {')': '(', '}': '{', ']': '['}\n        for char in s:\n            if char in mapping:\n                top = stack.pop() if stack else '#'\n                if mapping[char] != top:\n                    return False\n            else:\n                stack.append(char)\n        return not stack\n",
            "javascript": "var isValid = function(s) {\n    const stack = [];\n    const map = { ')': '(', '}': '{', ']': '[' };\n    for (let char of s) {\n        if (map[char]) {\n            if (stack.pop() !== map[char]) return false;\n        } else {\n            stack.push(char);\n        }\n    }\n    return stack.length === 0;\n};\n",
            "cpp": "#include <stack>\n#include <string>\n#include <unordered_map>\n\nclass Solution {\npublic:\n    bool isValid(std::string s) {\n        std::stack<char> st;\n        std::unordered_map<char, char> map = {{')', '('}, {'}', '{'}, {']', '['}};\n        for (char c : s) {\n            if (map.count(c)) {\n                if (st.empty() || st.top() != map[c]) return false;\n                st.pop();\n            } else {\n                st.push(c);\n            }\n        }\n        return st.empty();\n    }\n};\n"
        },
        "testcases": [
            {"s": "()", "expected": True},
            {"s": "()[]{}", "expected": True},
            {"s": "(]", "expected": False}
        ]
    },
    "longest-substring": {
        "id": 3,
        "title": "3. Longest Substring Without Repeating Characters",
        "difficulty": "Medium",
        "tags": ["Hash Table", "Sliding Window"],
        "coins": 100,
        "exp": 250,
        "description": "Given a string <code>s</code>, find length of longest substring without repeating characters.",
        "examples": [
            {"input": 's = "abcabcbb"', "output": "3", "explanation": "The answer is 'abc', length 3."}
        ],
        "constraints": ["0 <= s.length <= 5 * 10^4"],
        "templates": {
            "python": "class Solution:\n    def lengthOfLongestSubstring(self, s: str) -> int:\n        char_map = {}\n        left = max_len = 0\n        for right, char in enumerate(s):\n            if char in char_map and char_map[char] >= left:\n                left = char_map[char] + 1\n            char_map[char] = right\n            max_len = max(max_len, right - left + 1)\n        return max_len\n",
            "javascript": "var lengthOfLongestSubstring = function(s) {\n    let set = new Set(), left = 0, max = 0;\n    for (let right = 0; right < s.length; right++) {\n        while (set.has(s[right])) set.delete(s[left++]);\n        set.add(s[right]);\n        max = Math.max(max, right - left + 1);\n    }\n    return max;\n};\n",
            "cpp": "#include <string>\n#include <vector>\n#include <algorithm>\n\nclass Solution {\npublic:\n    int lengthOfLongestSubstring(std::string s) {\n        std::vector<int> map(256, -1);\n        int left = 0, max_len = 0;\n        for (int right = 0; right < s.size(); right++) {\n            if (map[s[right]] >= left) left = map[s[right]] + 1;\n            map[s[right]] = right;\n            max_len = std::max(max_len, right - left + 1);\n        }\n        return max_len;\n    }\n};\n"
        },
        "testcases": [
            {"s": "abcabcbb", "expected": 3},
            {"s": "bbbbb", "expected": 1}
        ]
    }
}

# --- UNIVERSAL PYTHON COMPILER UTILITIES ---
def ast_to_graph_dict(node):
    node_name = type(node).__name__
    details = ""
    if isinstance(node, ast.Name):
        details = f": {node.id}"
    elif isinstance(node, ast.Constant):
        details = f": {repr(node.value)}"
    elif isinstance(node, ast.FunctionDef):
        details = f": {node.name}()"
    elif isinstance(node, ast.arg):
        details = f": {node.arg}"

    res = {
        "name": f"{node_name}{details}",
        "line": getattr(node, 'lineno', 1),
        "children": []
    }

    for _, value in ast.iter_fields(node):
        if isinstance(value, list):
            for item in value:
                if isinstance(item, ast.AST):
                    res["children"].append(ast_to_graph_dict(item))
        elif isinstance(value, ast.AST):
            res["children"].append(ast_to_graph_dict(value))

    return res

@app.route('/api/compile', methods=['POST'])
def run_standalone_code():
    data = request.get_json(force=True, silent=True) or {}
    code = data.get('code', '')

    if not code.strip():
        return jsonify({'error': 'Code cannot be empty'}), 400

    try:
        with tempfile.TemporaryDirectory() as temp_dir:
            file_path = os.path.join(temp_dir, 'main.py')
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(code)

            start_t = time.perf_counter()
            res = subprocess.run([sys.executable, file_path], capture_output=True, text=True, timeout=10)
            elapsed_ms = round((time.perf_counter() - start_t) * 1000, 2)

            stdout, stderr = res.stdout, res.stderr
            output = (stdout + ('\n' + stderr if stderr else '')) if stdout else (stderr if stderr else '[Process completed with 0 output]')

            return jsonify({
                'output': output,
                'status': res.returncode,
                'execution_time': f"{elapsed_ms} ms"
            })
    except subprocess.TimeoutExpired:
        return jsonify({'error': 'Execution Terminated: 10s Time Limit Exceeded'}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/visualize-pipeline', methods=['POST'])
def visualize_pipeline():
    data = request.get_json(force=True, silent=True) or {}
    code = data.get('code', '')

    if not code.strip():
        return jsonify({'error': 'Code cannot be empty'}), 400

    try:
        tokens_list = []
        token_stream = tokenize.tokenize(io.BytesIO(code.encode('utf-8')).readline)
        for tok in token_stream:
            if tok.type not in (tokenize.ENCODING, tokenize.ENDMARKER):
                tokens_list.append({
                    'type': tokenize.tok_name[tok.type],
                    'value': tok.string,
                    'line': tok.start[0]
                })

        parsed_ast = ast.parse(code)
        ast_tree_data = ast_to_graph_dict(parsed_ast)

        dis_buffer = io.StringIO()
        dis.dis(code, file=dis_buffer)
        bytecode = dis_buffer.getvalue()

        c_transpiled = (
            "// Universal Python Transpiled C Representation\n"
            "#include <stdio.h>\n\n"
            "int main() {\n"
            "    printf(\"Py-Syntax-Lab native C pipeline translation.\\n\");\n"
            "    return 0;\n"
            "}"
        )

        return jsonify({
            'tokens': tokens_list,
            'ast_tree': ast_tree_data,
            'bytecode': bytecode,
            'target_c': c_transpiled
        })
    except SyntaxError as se:
        return jsonify({'error': f"Syntax Error on Line {se.lineno}: {se.msg}"}), 400
    except Exception as e:
        return jsonify({'error': str(e)}), 400

# --- AUTHENTICATION APIS ---
@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json(force=True, silent=True) or {}
    email = data.get('email', '').strip().lower()
    username = data.get('username', '').strip()
    password = data.get('password', '').strip()

    if not email or not username or not password:
        return jsonify({"error": "All fields are required."}), 400

    if email in USERS_DB:
        return jsonify({"error": "An account with this email already exists."}), 400

    USERS_DB[email] = {
        "username": username,
        "password_hash": hashlib.sha256(password.encode()).hexdigest(),
        "rank": "5,00,000",
        "coins": 500,
        "streak": 1,
        "solved": 0
    }
    return jsonify({
        "success": True,
        "user": {
            "email": email,
            "username": username,
            "rank": "5,00,000",
            "coins": 500,
            "streak": 1,
            "solved": 0
        }
    })

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json(force=True, silent=True) or {}
    email = data.get('email', '').strip().lower()
    password = data.get('password', '').strip()

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    if email not in USERS_DB:
        return jsonify({"error": "Invalid email or user not registered."}), 401

    pass_hash = hashlib.sha256(password.encode()).hexdigest()
    if USERS_DB[email]["password_hash"] != pass_hash:
        return jsonify({"error": "Incorrect password."}), 401

    user_info = USERS_DB[email]
    return jsonify({
        "success": True,
        "user": {
            "email": email,
            "username": user_info["username"],
            "rank": user_info["rank"],
            "coins": user_info["coins"],
            "streak": user_info["streak"],
            "solved": user_info["solved"]
        }
    })

# --- LEETCODE JUDGE & CHAT APIS ---
@app.route('/api/problems', methods=['GET'])
def get_problems():
    result = []
    for key, p in PROBLEMS.items():
        result.append({
            "key": key,
            "id": p["id"],
            "title": p["title"],
            "difficulty": p["difficulty"],
            "tags": p["tags"],
            "coins": p["coins"],
            "exp": p["exp"]
        })
    return jsonify(result)

@app.route('/api/problem/<key>', methods=['GET'])
def get_problem(key):
    if key not in PROBLEMS:
        return jsonify({"error": "Problem not found"}), 404
    return jsonify(PROBLEMS[key])

@app.route('/api/judge', methods=['POST'])
def judge_solution():
    data = request.get_json(force=True, silent=True) or {}
    code = data.get('code', '')
    problem_key = data.get('problem_key', 'two-sum')
    language = data.get('language', 'python').lower()
    is_submit = data.get('is_submit', False)

    if problem_key not in PROBLEMS:
        return jsonify({"error": "Invalid problem"}), 400

    problem = PROBLEMS[problem_key]
    all_tests = problem['testcases']
    tests_to_run = all_tests if is_submit else all_tests[:2]

    harness = f"""
import sys, json, time

{code}

sol = Solution()
tests = {json.dumps(tests_to_run)}
results = []
all_passed = True
total_start = time.perf_counter()

for i, tc in enumerate(tests):
    expected = tc['expected']
    start_t = time.perf_counter()
    try:
        if "{problem_key}" == "two-sum":
            actual = sol.twoSum(list(tc['nums']), int(tc['target']))
        elif "{problem_key}" == "palindrome-number":
            actual = sol.isPalindrome(int(tc['x']))
        elif "{problem_key}" == "valid-parentheses":
            actual = sol.isValid(str(tc['s']))
        elif "{problem_key}" == "longest-substring":
            actual = sol.lengthOfLongestSubstring(str(tc['s']))
        else:
            actual = None

        passed = (actual == expected)
        if not passed:
            all_passed = False

        results.append({{
            "test_num": i + 1,
            "passed": passed,
            "expected": expected,
            "actual": actual,
            "runtime_ms": round((time.perf_counter() - start_t) * 1000, 2)
        }})
        if not passed and {str(is_submit)}:
            break
    except Exception as err:
        all_passed = False
        results.append({{
            "test_num": i + 1,
            "passed": False,
            "error": str(err),
            "expected": expected,
            "actual": "Runtime Error"
        }})
        break

total_time_ms = round((time.perf_counter() - total_start) * 1000, 2)
print("___JUDGE_OUTPUT___")
print(json.dumps({{
    "all_passed": all_passed,
    "total_time_ms": total_time_ms,
    "results": results
}}))
"""

    try:
        with tempfile.TemporaryDirectory() as temp_dir:
            file_path = os.path.join(temp_dir, 'solution.py')
            with open(file_path, 'w', encoding='utf-8') as f:
                f.write(harness)

            res = subprocess.run([sys.executable, file_path], capture_output=True, text=True, timeout=8)

            if res.returncode != 0:
                return jsonify({
                    "status": "Runtime Error",
                    "error": res.stderr.strip() or res.stdout.strip(),
                    "passed_count": 0,
                    "total_count": len(tests_to_run)
                })

            output = res.stdout
            if "___JUDGE_OUTPUT___" not in output:
                return jsonify({"status": "Runtime Error", "error": output})

            judge_data = json.loads(output.split("___JUDGE_OUTPUT___")[1].strip())
            passed_count = sum(1 for r in judge_data["results"] if r["passed"])
            total_count = len(tests_to_run)
            verdict = "Accepted" if judge_data["all_passed"] else "Wrong Answer"

            return jsonify({
                "status": verdict,
                "runtime": f"{judge_data['total_time_ms']} ms",
                "memory": "15.4 MB",
                "passed_count": passed_count,
                "total_count": total_count,
                "coins_earned": problem["coins"] if verdict == "Accepted" and is_submit else 0,
                "exp_earned": problem["exp"] if verdict == "Accepted" and is_submit else 0,
                "details": judge_data["results"]
            })

    except subprocess.TimeoutExpired:
        return jsonify({"status": "Time Limit Exceeded", "error": "Execution exceeded 8.0s timeout limit."})
    except Exception as e:
        return jsonify({"status": "Internal Error", "error": str(e)})

@app.route('/api/chat/<room_id>', methods=['GET'])
def get_chat_messages(room_id):
    messages = CHAT_ROOMS.get(room_id, [])
    return jsonify({"room": room_id, "messages": messages, "online_count": 18 + len(messages)})

@app.route('/api/chat/<room_id>', methods=['POST'])
def post_chat_message(room_id):
    data = request.get_json(force=True, silent=True) or {}
    user = data.get('user', 'chiragrajdadhich05iitp')
    text = data.get('text', '').strip()
    avatar = data.get('avatar', 'AstroDev')
    rank = data.get('rank', 'Diamond')

    if not text:
        return jsonify({"error": "Empty message"}), 400

    if room_id not in CHAT_ROOMS:
        CHAT_ROOMS[room_id] = []

    new_msg = {
        "id": len(CHAT_ROOMS[room_id]) + 1,
        "user": user,
        "avatar": avatar,
        "rank": rank,
        "text": text,
        "time": datetime.now().strftime("%H:%M"),
        "reactions": {"🔥": 1}
    }
    CHAT_ROOMS[room_id].append(new_msg)
    return jsonify(new_msg)

@app.route('/api/chat/<room_id>/react', methods=['POST'])
def react_chat_message(room_id):
    data = request.get_json(force=True, silent=True) or {}
    msg_id = data.get('msg_id')
    emoji = data.get('emoji', '🔥')

    if room_id in CHAT_ROOMS:
        for m in CHAT_ROOMS[room_id]:
            if m['id'] == msg_id:
                m['reactions'][emoji] = m['reactions'].get(emoji, 0) + 1
                return jsonify(m)
    return jsonify({"error": "Message not found"}), 404

@app.route('/api/ai-assistant', methods=['POST'])
def ai_assistant():
    if not client:
        return jsonify({'error': 'Gemini API Key not set.'}), 400
    try:
        data = request.get_json(force=True, silent=True) or {}
        code = data.get('code', '')
        action = data.get('action', 'explain')
        user_prompt = data.get('prompt', '')

        if action == 'explain':
            prompt = f"Analyze and explain this code solution with Time & Space Complexity:\n\n{code}"
        elif action == 'fix':
            prompt = f"Find edge case bugs and optimize this algorithm code:\n\n{code}"
        else:
            prompt = f"Context Code:\n{code}\n\nQuestion: {user_prompt}"

        response = client.models.generate_content(model='gemini-2.5-flash', contents=prompt)
        return jsonify({'response': response.text})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    port = int(os.environ.get("PORT", 5000))
    app.run(host='0.0.0.0', port=port, debug=True)