import re

TOKEN_TYPES = [
    ('COMMENT', r'#[^\n]*'),      # Comments support added
    ('NUMBER',  r'\d+'),
    ('PLUS',    r'\+'),
    ('MINUS',   r'-'),
    ('MUL',     r'\*'),
    ('DIV',     r'/'),
    ('LPAREN',  r'\('),
    ('RPAREN',  r'\)'),
    ('SKIP',    r'[ \t\n\r]+'),
]

class Token:
    def __init__(self, type_, value):
        self.type = type_
        self.value = value

    def to_dict(self):
        return {"type": self.type, "value": self.value}

def tokenize(code):
    tokens = []
    pos = 0
    while pos < len(code):
        match = None
        for token_type, regex in TOKEN_TYPES:
            pattern = re.compile(regex)
            match = pattern.match(code, pos)
            if match:
                text = match.group(0)
                if token_type not in ('SKIP', 'COMMENT'):
                    tokens.append(Token(token_type, int(text) if token_type == 'NUMBER' else text))
                pos = match.end()
                break
        if not match:
            raise SyntaxError(f"Unexpected character: {code[pos]}")
    tokens.append(Token('EOF', None))
    return tokens