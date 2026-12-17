package com.vexsa.ai

data class WakeMatchResult(
    val matched: Boolean,
    val trailingCommand: String = ""
)

object WakeWordMatcher {
    private val patterns = listOf(
        Regex(
            """(?:^|[\s,،.!?؟])(?:يا\s*)?(?:فيكسا|فيكسه|فيكسى|فكسا|فكسه|بيكسا|ويكسا|ڤيكسا)(?=$|[\s,،.!?؟])""",
            RegexOption.IGNORE_CASE
        ),
        Regex(
            """(?:^|[\s,.!?])(?:(?:ya|yah|hey|hi|ok|okay)\s+)?(?:vexa|vexsa|vixa|fiksa|bexa|fexa)(?=$|[\s,.!?])""",
            RegexOption.IGNORE_CASE
        )
    )

    fun matchCandidates(candidates: List<String>?): WakeMatchResult {
        if (candidates.isNullOrEmpty()) return WakeMatchResult(false)
        for (raw in candidates) {
            val clean = raw.replace(Regex("""\s+"""), " ").trim()
            if (clean.isEmpty()) continue
            for (regex in patterns) {
                val found = regex.find(clean)
                if (found != null) {
                    val trailing = clean
                        .substring(found.range.last + 1)
                        .replace(Regex("""^[\s,،.!?:;\-—]+"""), "")
                        .trim()
                    return WakeMatchResult(matched = true, trailingCommand = trailing)
                }
            }
        }
        return WakeMatchResult(false)
    }
}
