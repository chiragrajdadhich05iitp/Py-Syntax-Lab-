class NumberNode:
    def __init__(self, token):
        self.value = token.value

    def to_dict(self):
        return {"type": "Number", "value": self.value}

class BinOpNode:
    def __init__(self, left, op, right):
        self.left = left
        self.op = op
        self.right = right

    def to_dict(self):
        return {
            "type": "BinaryOp",
            "op": self.op,
            "left": self.left.to_dict(),
            "right": self.right.to_dict()
        }

class Parser:
    def __init__(self, tokens):
        self.tokens = tokens
        self.pos = 0

    def current(self):
        return self.tokens[self.pos]

    def eat(self, token_type):
        if self.current().type == token_type:
            token = self.current()
            self.pos += 1
            return token
        raise SyntaxError(f"Expected {token_type}, got {self.current().type}")

    def factor(self):
        token = self.current()
        if token.type == 'NUMBER':
            self.eat('NUMBER')
            return NumberNode(token)
        elif token.type == 'LPAREN':
            self.eat('LPAREN')
            node = self.expr()
            self.eat('RPAREN')
            return node
        raise SyntaxError(f"Invalid syntax at: {token.value}")

    def term(self):
        node = self.factor()
        while self.current().type in ('MUL', 'DIV'):
            op = self.eat(self.current().type)
            node = BinOpNode(node, op.value, self.factor())
        return node

    def expr(self):
        node = self.term()
        while self.current().type in ('PLUS', 'MINUS'):
            op = self.eat(self.current().type)
            node = BinOpNode(node, op.value, self.term())
        return node

    def parse(self):
        return self.expr()