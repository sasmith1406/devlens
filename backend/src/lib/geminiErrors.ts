
export const getGeminiErrorStatus = (error: unknown): number | undefined => {
  if (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof error.status === "number"
  ) {
    return error.status;
  }

  return undefined;
};

export const getGeminiErrorResponse = (error: unknown) => {
  const status = getGeminiErrorStatus(error);

  if (status === 400) {
    return {
      status: 400,
      message:
        "The AI request was invalid. Please check your input and try again.",
    };
  }

  if (status === 401 || status === 403) {
    return {
      status: 503,
      message:
        "The AI service is currently unavailable due to an authentication or configuration issue.",
    };
  }

  if (status === 429) {
    return {
      status: 429,
      message:
        "The AI service rate limit has been reached. Please try again later.",
    };
  }

  if ([500, 502, 503, 504].includes(status ?? 0)) {
    return {
      status: 503,
      message:
        "The AI service is temporarily unavailable. Please try again later.",
    };
  }

  return {
    status: 502,
    message: "The AI request failed. Please try again.",
  };
};

export const generateWithFallback = async <T>(
  generateContent: (model: string) => Promise<T>,
): Promise<T> => {
  try {
    return await generateContent("gemini-3.5-flash-lite");
  } catch (error) {
    const status = getGeminiErrorStatus(error);

    const fallbackStatuses = [429, 500, 502, 503, 504];

    if (!fallbackStatuses.includes(status ?? 0)) {
      throw error;
    }

    return await generateContent("gemini-3.8-flash");
  }
};
