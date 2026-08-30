from compiler.parser import NumberNode, BinOpNode

class CodeGenerator:
    def evaluate(self, node):
        if isinstance(node, NumberNode):
            return node.value
        elif isinstance(node, BinOpNode):
            left_val = self.evaluate(node.left)
            right_val = self.evaluate(node.right)
            if node.op == '+': return left_val + right_val
            if node.op == '-': return left_val - right_val
            if node.op == '*': return left_val * right_val
            if node.op == '/': return left_val // right_val
        raise ValueError("Invalid AST Node")

    def generate_c(self, node):
        if isinstance(node, NumberNode):
            return str(node.value)
        elif isinstance(node, BinOpNode):
            left_c = self.generate_c(node.left)
            right_c = self.generate_c(node.right)
            return f"({left_c} {node.op} {right_c})"
        raise ValueError("Invalid AST Node")