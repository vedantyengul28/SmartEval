/** Starter code shown when a student switches programming language. */
export const codeLanguages = [
{ value: 'java', label: 'Java 17' },
{ value: 'python', label: 'Python 3.11' },
{ value: 'cpp', label: 'C++ 17' },
{ value: 'javascript', label: 'JavaScript (Node 20)' }];


export const codeTemplates: Record<string, string> = {
  java: 'public class Solution {\n    public static boolean isPalindrome(String s) {\n        // Write your solution here\n        return false;\n    }\n}\n',
  python: 'def is_palindrome(s: str) -> bool:\n    # Write your solution here\n    return False\n',
  cpp: '#include <string>\n\nbool isPalindrome(const std::string& s) {\n    // Write your solution here\n    return false;\n}\n',
  javascript: 'function isPalindrome(s) {\n  // Write your solution here\n  return false;\n}\n\nmodule.exports = { isPalindrome };\n'
};