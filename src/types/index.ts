export interface User {
  username: string;
  role: string;
}

export interface Report {
  id: string;
  title: string;
  content: string;
  timestamp: string;
  status: 'pending' | 'analyzed';
  messages: Array<{
    role: 'user' | 'assistant';
    text: string;
  }>;
}
