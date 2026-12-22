export interface VoiceExtraction {
  transcript: string;
  roman_urdu: string;
  english: string;
  language: string;
  self_corrections: string[];
}

export interface ImageExtraction {
  document_type: string;
  extracted_text: string;
  english_summary: string;
  amount_pkr?: number;
  date?: string;
  reference_no?: string;
  bank_name?: string;
  account_title?: string;
  payer_name?: string;
  plot_no?: string;
}
