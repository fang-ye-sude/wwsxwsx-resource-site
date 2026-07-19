function normalizeModerationText(value) {
  return String(value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseKeywordList(value) {
  return String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function createContentModerator(options = {}) {
  const blockedKeywords = parseKeywordList(options.blockedKeywords);
  const maxUrls = Number.isFinite(Number(options.maxUrls)) ? Number(options.maxUrls) : 5;
  const maxRepeatedChars = Math.min(
    Number.isFinite(Number(options.maxRepeatedChars))
      ? Number(options.maxRepeatedChars)
      : 20,
    100, // 防止 ReDoS：限制重复字符检测上限
  );

  function review(payload = {}) {
    const title = normalizeModerationText(payload.title);
    const content = normalizeModerationText(payload.content);
    const combined = `${title} ${content}`.trim();
    const lowerCombined = combined.toLowerCase();
    const reasons = [];

    const matchedKeywords = blockedKeywords.filter((keyword) =>
      lowerCombined.includes(keyword.toLowerCase()),
    );

    if (matchedKeywords.length) {
      reasons.push('blocked_keyword');
    }

    const urlCount = (combined.match(/https?:\/\/|www\./gi) || []).length;
    if (urlCount > maxUrls) {
      reasons.push('too_many_links');
    }

    const repeatedCharPattern = new RegExp(`(.)\\1{${Math.max(maxRepeatedChars - 1, 1)},}`);
    if (repeatedCharPattern.test(combined)) {
      reasons.push('repeated_characters');
    }

    return {
      status: reasons.length ? 'rejected' : 'pending',
      reasons,
      matchedKeywords,
    };
  }

  return { review };
}

module.exports = {
  createContentModerator,
};
