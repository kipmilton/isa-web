import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Clock,
  LayoutGrid,
  Sparkles,
} from "lucide-react";
import type { TrendingPost } from "@/services/trendingPostsService";

interface TrendingSectionProps {
  posts: TrendingPost[];
  loading: boolean;
}

const formatPostDate = (dateStr?: string) => {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const estimateReadTime = (text?: string) => {
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.ceil(words / 180));
  return `${mins} min read`;
};

const getPostCta = (post: TrendingPost, index: number) => {
  if (index === 0) {
    return {
      text: post.button_text?.trim() || "Start shopping through chat",
      url: "/chat",
      badge: "Featured",
    };
  }
  if (index === 1) {
    return {
      text: post.button_text?.trim() || "Send a gift",
      url: "/gift",
      badge: "Gifting",
    };
  }
  if (index === 2) {
    return {
      text: post.button_text?.trim() || "Start shopping",
      url: "/shop",
      badge: "Website",
    };
  }
  return {
    text: post.button_text?.trim() || "Explore now",
    url: post.link_url?.trim() || "/shop",
    badge: "Update",
  };
};

const ActionLink = ({
  url,
  className,
  children,
}: {
  url: string;
  className: string;
  children: React.ReactNode;
}) => {
  const isExternal = /^https?:\/\//i.test(url);
  if (isExternal) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={url} className={className}>
      {children}
    </Link>
  );
};

const PostImage = ({
  src,
  alt,
  fallbackClassName,
  className = "",
}: {
  src?: string;
  alt: string;
  fallbackClassName: string;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center ${fallbackClassName} ${className}`}
      >
        <Sparkles className="w-6 h-6 opacity-75" />
        <span className="text-xs font-semibold opacity-85 line-clamp-2 max-w-[200px]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
};

const TrendingSection = ({ posts, loading }: TrendingSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const featuredPost = posts[0];
  const sidePosts = posts.slice(1, 3);

  const handleToggleExpand = () => {
    setIsExpanded((prev) => {
      const next = !prev;
      if (!next && sectionRef.current) {
        sectionRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return next;
    });
  };

  return (
    <section
      ref={sectionRef}
      id="trending"
      className="py-12 sm:py-16 lg:py-[72px] bg-[#FFF8F0] text-[#141B2D] scroll-mt-20"
    >
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8">
        {/* Section Header */}
        <div className="flex items-end justify-between gap-4 flex-wrap mb-8 sm:mb-10">
          <div>
            <div className="text-[12px] sm:text-[13px] font-bold tracking-[0.12em] uppercase text-[#C2410C] mb-2">
              News &amp; updates
            </div>
            <h2 className="text-[30px] sm:text-[40px] leading-[1.1] font-extrabold tracking-[-0.02em] text-[#141B2D]">
              What&apos;s trending
            </h2>
          </div>

          {!loading && posts.length > 0 && (
            <button
              type="button"
              onClick={handleToggleExpand}
              aria-expanded={isExpanded}
              className="inline-flex items-center gap-2 text-[#C2410C] hover:text-[#141B2D] hover:underline font-bold text-sm transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <>
                  <LayoutGrid className="w-4 h-4" />
                  Back to compact view
                </>
              ) : (
                <>
                  Read more
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          )}
        </div>

        {/* Loading Skeleton */}
        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6">
            <div className="rounded-[24px] border border-[#F3E3D3] bg-[#FFE7CC]/50 p-6 sm:p-10 min-h-[320px] animate-pulse" />
            <div className="flex flex-col gap-6">
              <div className="rounded-[20px] border border-[#F3E3D3] bg-white p-4 min-h-[152px] animate-pulse" />
              <div className="rounded-[20px] border border-[#F3E3D3] bg-white p-4 min-h-[152px] animate-pulse" />
            </div>
          </div>
        ) : posts.length > 0 ? (
          !isExpanded ? (
            /* COLLAPSED VIEW: Asymmetric Bento Grid */
            <>
              <div
                className={`grid grid-cols-1 ${
                  sidePosts.length > 0 ? "lg:grid-cols-[1.35fr_1fr]" : ""
                } gap-5 sm:gap-6`}
              >
                {/* Featured Card (#1) */}
                {featuredPost && (() => {
                  const cta = getPostCta(featuredPost, 0);
                  const dateLabel = formatPostDate(featuredPost.created_at);
                  const imageUrl =
                    featuredPost.image_url || featuredPost.image_file_path;

                  return (
                    <article
                      key={featuredPost.id}
                      className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center rounded-[24px] border border-[#F3E3D3] p-6 sm:p-8 lg:p-10 transition-shadow hover:shadow-md"
                      style={{
                        background: "linear-gradient(135deg, #FFE7CC, #FFF6EC)",
                      }}
                    >
                      <div className="flex flex-col items-start">
                        <span className="inline-block px-3 py-1.5 rounded-full bg-[#FF7A00]/[0.16] text-[#9A3412] text-xs font-bold tracking-[0.04em]">
                          {dateLabel
                            ? `${cta.badge} · ${dateLabel}`
                            : cta.badge}
                        </span>

                        <h3 className="mt-4 mb-3 text-[24px] sm:text-[30px] lg:text-[32px] leading-[1.15] font-extrabold tracking-[-0.02em] text-[#141B2D]">
                          {featuredPost.title}
                        </h3>

                        <p className="mb-6 text-[15px] sm:text-[16px] leading-[1.65] text-[#4B5468] line-clamp-4">
                          {featuredPost.description}
                        </p>

                        <ActionLink
                          url={cta.url}
                          className="inline-flex items-center justify-center gap-2 min-h-[46px] px-[22px] rounded-full bg-[#F26B00] hover:bg-[#D95F00] text-white font-bold text-[15px] sm:text-base transition-colors shadow-sm"
                        >
                          {cta.text}
                        </ActionLink>
                      </div>

                      <div className="w-full h-[220px] sm:h-[260px] md:h-full md:min-h-[280px] rounded-[20px] overflow-hidden bg-gradient-to-br from-[#FF7A00] to-[#FF9F43]">
                        <PostImage
                          src={imageUrl}
                          alt={featuredPost.title}
                          fallbackClassName="bg-gradient-to-br from-[#FF7A00] to-[#FF9F43] text-white"
                        />
                      </div>
                    </article>
                  );
                })()}

                {/* Side Stack (#2 & #3) */}
                {sidePosts.length > 0 && (
                  <div className="flex flex-col gap-5 sm:gap-6">
                    {sidePosts.map((post, i) => {
                      const realIndex = i + 1;
                      const cta = getPostCta(post, realIndex);
                      const imageUrl = post.image_url || post.image_file_path;
                      const isWarmAccent = i === 0;

                      return (
                        <article
                          key={post.id}
                          className="flex-1 bg-white border border-[#F3E3D3] rounded-[20px] p-4 grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-4 sm:gap-5 items-center transition-shadow hover:shadow-md"
                        >
                          <div
                            className={`w-full h-[170px] sm:h-full sm:min-h-[124px] rounded-[14px] overflow-hidden ${
                              isWarmAccent ? "bg-[#FFF1E3]" : "bg-[#F1F4F9]"
                            }`}
                          >
                            <PostImage
                              src={imageUrl}
                              alt={post.title}
                              fallbackClassName={
                                isWarmAccent
                                  ? "bg-[#FFF1E3] text-[#B34700]"
                                  : "bg-[#F1F4F9] text-[#475569]"
                              }
                            />
                          </div>

                          <div className="flex flex-col items-start">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                                isWarmAccent
                                  ? "bg-[#FFF1E3] text-[#B34700]"
                                  : "bg-[#F1F4F9] text-[#475569]"
                              }`}
                            >
                              {cta.badge}
                            </span>

                            <h3 className="mt-2.5 mb-1.5 text-[18px] leading-[1.3] font-bold text-[#141B2D]">
                              {post.title}
                            </h3>

                            <p className="mb-3 text-[14px] leading-[1.6] text-[#5B6275] line-clamp-3">
                              {post.description}
                            </p>

                            <ActionLink
                              url={cta.url}
                              className="inline-flex items-center gap-1.5 text-[#C2410C] hover:text-[#141B2D] hover:underline font-bold text-sm transition-colors"
                            >
                              {cta.text}
                              <ArrowRight className="w-4 h-4" />
                            </ActionLink>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Bottom Read More Pill */}
              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={handleToggleExpand}
                  aria-expanded={isExpanded}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#F3E3D3] bg-white hover:bg-[#FFF1E3] text-[#C2410C] hover:text-[#141B2D] font-bold text-sm transition-colors shadow-sm cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  Read more ({posts.length} {posts.length === 1 ? "post" : "posts"})
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            /* EXPANDED VIEW: Full-Width Editorial Blog Stream (One Below the Other) */
            <div className="space-y-6 sm:space-y-8">
              {posts.map((post, index) => {
                const cta = getPostCta(post, index);
                const dateLabel = formatPostDate(post.created_at);
                const readTime = estimateReadTime(post.description);
                const imageUrl = post.image_url || post.image_file_path;
                const isLead = index === 0;
                const imageOnRight = index % 2 === 1;
                const storyNumber = String(index + 1).padStart(2, "0");

                return (
                  <article
                    key={post.id}
                    className={`w-full rounded-[24px] border border-[#F3E3D3] overflow-hidden transition-shadow hover:shadow-lg ${
                      isLead ? "" : "bg-white"
                    }`}
                    style={
                      isLead
                        ? {
                            background:
                              "linear-gradient(135deg, #FFE7CC 0%, #FFF6EC 65%, #FFFFFF 100%)",
                          }
                        : undefined
                    }
                  >
                    <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                      {/* Cover Media */}
                      <div
                        className={`lg:col-span-5 relative min-h-[220px] sm:min-h-[280px] lg:min-h-[340px] ${
                          imageOnRight ? "lg:order-2" : "lg:order-1"
                        } ${
                          isLead
                            ? "bg-gradient-to-br from-[#FF7A00] to-[#FF9F43]"
                            : index % 2 === 1
                            ? "bg-[#FFF1E3]"
                            : "bg-[#F1F4F9]"
                        }`}
                      >
                        <PostImage
                          src={imageUrl}
                          alt={post.title}
                          fallbackClassName={
                            isLead
                              ? "bg-gradient-to-br from-[#FF7A00] to-[#FF9F43] text-white"
                              : index % 2 === 1
                              ? "bg-[#FFF1E3] text-[#B34700]"
                              : "bg-[#F1F4F9] text-[#475569]"
                          }
                        />
                        {/* Story index pill overlay */}
                        <span className="absolute top-4 left-4 inline-flex items-center justify-center px-2.5 py-1 rounded-full bg-[#141B2D]/80 backdrop-blur-sm text-white text-xs font-bold tracking-wider">
                          {storyNumber}
                        </span>
                      </div>

                      {/* Full-Width Editorial Body */}
                      <div
                        className={`lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between ${
                          imageOnRight ? "lg:order-1" : "lg:order-2"
                        }`}
                      >
                        <div>
                          {/* Meta Row */}
                          <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold text-[#64748B] mb-4">
                            <span
                              className={`inline-block px-3 py-1 rounded-full font-bold ${
                                isLead
                                  ? "bg-[#FF7A00]/[0.16] text-[#9A3412]"
                                  : index % 2 === 1
                                  ? "bg-[#FFF1E3] text-[#B34700]"
                                  : "bg-[#F1F4F9] text-[#475569]"
                              }`}
                            >
                              {cta.badge}
                            </span>

                            {dateLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{dateLabel}</span>
                              </>
                            )}

                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5" />
                              {readTime}
                            </span>
                          </div>

                          {/* Title */}
                          <h3 className="text-[22px] sm:text-[28px] lg:text-[32px] leading-[1.18] font-extrabold tracking-[-0.02em] text-[#141B2D] mb-4">
                            {post.title}
                          </h3>

                          {/* Full Post Content */}
                          <p className="text-[15px] sm:text-[16px] leading-[1.75] text-[#4B5468] whitespace-pre-line">
                            {post.description}
                          </p>
                        </div>

                        {/* Action Footer */}
                        <div className="mt-6 pt-5 border-t border-[#F3E3D3]/80 flex flex-wrap items-center justify-between gap-3">
                          <ActionLink
                            url={cta.url}
                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[46px] px-6 rounded-full bg-[#F26B00] hover:bg-[#D95F00] text-white font-bold text-sm sm:text-[15px] transition-colors shadow-sm"
                          >
                            {cta.text}
                            <ArrowRight className="w-4 h-4" />
                          </ActionLink>

                          <span className="hidden sm:inline-block text-xs font-semibold text-[#94A3B8]">
                            Story {index + 1} of {posts.length}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Bottom Collapse Control */}
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={handleToggleExpand}
                  aria-expanded={isExpanded}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[#F3E3D3] bg-white hover:bg-[#FFF1E3] text-[#C2410C] hover:text-[#141B2D] font-bold text-sm transition-colors shadow-sm cursor-pointer"
                >
                  <LayoutGrid className="w-4 h-4" />
                  Back to compact view
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="rounded-[20px] border border-[#F3E3D3] bg-white p-10 text-center text-[#5B6275]">
            <p>No trending posts available at the moment.</p>
          </div>
        )}
      </div>
    </section>
  );
};

export default TrendingSection;
