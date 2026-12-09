// Prueba grande de la base de C++ para el panel Compilador (pegar entera en el panel y pulsar "Compilar y ejecutar").
// Cada sección imprime PASS/FAIL/SKIP; el código de salida es el número de fallos. Sin excepciones (-fno-exceptions) ni hilos (wasip1).
// Las funciones de C++20/23 van protegidas por macros de prueba de características: si el compilador no las trae, la sección sale SKIP.

// ───────────────────────── 1. Preprocesador ─────────────────────────
#include <algorithm>
#include <array>
#include <bit>
#include <cassert>
#include <cctype>
#include <chrono>
#include <climits>
#include <cmath>
#include <concepts>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <iostream>
#include <iterator>
#include <limits>
#include <map>
#include <memory>
#include <numeric>
#include <optional>
#include <random>
#include <ranges>
#include <set>
#include <sstream>
#include <string>
#include <string_view>
#include <tuple>
#include <type_traits>
#include <unordered_map>
#include <utility>
#include <variant>
#include <vector>
#if __has_include(<expected>)
#include <expected>
#endif
#if __has_include(<format>)
#include <format>
#endif
#if __has_include(<print>)
#include <print>
#endif
#if __has_include(<span>)
#include <span>
#endif
#if __has_include(<numbers>)
#include <numbers>
#endif
#if __has_include(<source_location>)
#include <source_location>
#endif
#if __has_include(<mdspan>)
#include <mdspan>
#endif
#if __has_include(<no_existe_para_nada.h>)
#error "__has_include devolvió true para un archivo que no existe"
#endif

static int g_pass = 0, g_fail = 0, g_skip = 0;
#define CHECK(...) do { if ((__VA_ARGS__)) { ++g_pass; } else { ++g_fail; std::printf("  FAIL %s:%d  %s\n", __FILE__, __LINE__, #__VA_ARGS__); } } while (0)
#define SECTION(name) std::printf("[%s]\n", name)
#define SKIP(why) do { ++g_skip; std::printf("  SKIP %s\n", why); } while (0)

// Macros: stringify, pegado de tokens, variádicas, __VA_OPT__, anidamiento
#define STR(x) #x
#define XSTR(x) STR(x)
#define CAT(a, b) a##b
#define XCAT(a, b) CAT(a, b)
#define SQUARE(x) ((x) * (x))
#define MAX2(a, b) ((a) > (b) ? (a) : (b))
#define COUNT_ARGS(...) std::tuple_size_v<decltype(std::make_tuple(__VA_ARGS__))>
#define ADD_OPT(a, ...) (a __VA_OPT__(+ (__VA_ARGS__)))   // __VA_OPT__: solo suma si hay un segundo argumento
#define VERSION_MAJOR 1
#define VERSION_MINOR 4
#define VERSION_STR XSTR(VERSION_MAJOR) "." XSTR(VERSION_MINOR)
#define DECLARE_GETTER(type, name) type get_##name() const { return name##_; }
#define UNIQUE_VAR XCAT(unique_, __COUNTER__)
#undef VERSION_MINOR
#define VERSION_MINOR 5

#ifndef VEMU_TEST
#define VEMU_TEST 1
#endif
#ifdef VEMU_TEST
constexpr int kDefinedByIfdef = 1;
#else
constexpr int kDefinedByIfdef = 0;
#endif
#if defined(__clang__) && !defined(__GNUC_MINOR__x)
constexpr bool kIsClang = true;
#else
constexpr bool kIsClang = false;
#endif
#if __cplusplus >= 202302L
constexpr int kStd = 23;
#elif __cplusplus >= 202002L
constexpr int kStd = 20;
#elif __cplusplus >= 201703L
constexpr int kStd = 17;
#else
#error "Se necesita C++17 como mínimo"
#endif

static void test_preprocessor() {
  SECTION("preprocesador");
  CHECK(std::string(STR(hola mundo)) == "hola mundo");
  CHECK(std::string(XSTR(VERSION_MAJOR)) == "1");
  CHECK(std::string(VERSION_STR) == "1.5");
  int CAT(var, 1) = 10, XCAT(var, 2) = 20;
  CHECK(var1 + var2 == 30);
  CHECK(SQUARE(3 + 1) == 16);            // los paréntesis del macro importan
  CHECK(MAX2(3, 9) == 9);
  CHECK(COUNT_ARGS(1, 2, 3, 4) == 4);
  CHECK(ADD_OPT(1) == 1);
  CHECK(ADD_OPT(1, 5) == 6);
  CHECK(kDefinedByIfdef == 1);
  CHECK(kIsClang);
  CHECK(kStd >= 17);
  std::printf("  __cplusplus=%ld (C++%d)\n", (long)__cplusplus, kStd);
  CHECK(__LINE__ > 100);
  CHECK(std::strlen(__FILE__) > 0);
  CHECK(std::strcmp(__func__, "test_preprocessor") == 0);
  CHECK(__COUNTER__ + 1 == __COUNTER__);   // contador que sube con cada uso
  CHECK(std::strlen(__DATE__) == 11 && std::strlen(__TIME__) == 8);
  CHECK(__STDC_HOSTED__ == 1);
  CHECK(sizeof(void*) == 4);               // wasm32
#ifdef __wasm32__
  CHECK(true);
#else
  CHECK(false);
#endif
#ifdef __wasi__
  CHECK(true);
#else
  CHECK(false);
#endif
#if defined(__cpp_exceptions)
  CHECK(false);                             // compilamos con -fno-exceptions
#endif
#if VERSION_MAJOR == 1 && (VERSION_MINOR > 4 || defined(NOPE)) && !defined(NOPE)
  CHECK(true);
#else
  CHECK(false);
#endif
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wunused-variable"
  int unused_but_silenced = 0;
  _Pragma("GCC diagnostic ignored \"-Wunused-variable\"")
#pragma GCC diagnostic pop
  int UNIQUE_VAR = 1, UNIQUE_VAR = 2;      // dos nombres distintos gracias a __COUNTER__
  (void)unused_but_silenced;
#if __has_cpp_attribute(nodiscard)
  CHECK(true);
#else
  CHECK(false);
#endif
#if __has_builtin(__builtin_popcount)
  CHECK(__builtin_popcount(0xFFu) == 8);
#else
  CHECK(false);
#endif
}

// ───────────────────────── 2. Tipos básicos y límites ─────────────────────────
static void test_types() {
  SECTION("tipos y límites");
  CHECK(sizeof(char) == 1 && sizeof(short) == 2 && sizeof(int) == 4 && sizeof(long) == 4 && sizeof(long long) == 8);
  CHECK(sizeof(float) == 4 && sizeof(double) == 8);
  CHECK(std::numeric_limits<int32_t>::max() == INT32_MAX);
  CHECK(std::numeric_limits<uint8_t>::max() == 255);
  CHECK(std::numeric_limits<double>::epsilon() < 1e-10);
  CHECK(std::is_same_v<std::int64_t, long long>);
  CHECK((std::is_same_v<decltype(1 + 1.0f), float>));
  CHECK(std::is_signed_v<char> == std::is_signed_v<signed char> || !std::is_signed_v<char>);
  CHECK(0.1 + 0.2 != 0.3);
  CHECK(std::abs((0.1 + 0.2) - 0.3) < 1e-12);
  CHECK(std::isnan(std::nan("")));
  CHECK(std::isinf(std::numeric_limits<double>::infinity()));
  CHECK(7 / 2 == 3 && -7 / 2 == -3 && -7 % 3 == -1);
  CHECK((1u << 31) == 2147483648u);
  CHECK(static_cast<uint8_t>(300) == 44);
  CHECK(std::sqrt(2.0) > 1.41421 && std::sqrt(2.0) < 1.41422);
  CHECK(std::pow(2, 10) == 1024.0);
  CHECK(std::fabs(std::sin(M_PI / 2) - 1.0) < 1e-12);
  CHECK(std::lround(2.5) == 3);
  CHECK(std::hypot(3.0, 4.0) == 5.0);
  char buf[64];
  std::snprintf(buf, sizeof buf, "%5.2f|%-4d|%04x|%s|%c|%lld", 3.14159, 42, 255, "ok", 'z', 1234567890123LL);
  CHECK(std::string(buf) == " 3.14|42  |00ff|ok|z|1234567890123");
}

// ───────────────────────── 3. Clases, herencia, RTTI ─────────────────────────
struct Shape {
  virtual ~Shape() = default;
  virtual double area() const = 0;
  virtual const char* name() const { return "shape"; }
  static inline int count = 0;           // miembro estático inline (C++17)
  Shape() { ++count; }
};
struct Rect : Shape {
  double w, h;
  Rect(double w_, double h_) : w(w_), h(h_) {}
  double area() const override { return w * h; }
  const char* name() const override { return "rect"; }
};
struct Circle final : Shape {
  double r;
  explicit Circle(double r_) : r(r_) {}
  double area() const override { return 3.14159265358979 * r * r; }
};
class Counter {
  int value_ = 0;
public:
  DECLARE_GETTER(int, value)
  Counter& add(int n) { value_ += n; return *this; }
  auto operator<=>(const Counter&) const = default;     // C++20
  Counter operator+(const Counter& o) const { Counter c; c.value_ = value_ + o.value_; return c; }
  explicit operator bool() const { return value_ != 0; }
};
struct Point { int x, y; friend bool operator==(const Point&, const Point&) = default; };

static int g_dtor = 0;
struct Tracked { ~Tracked() { ++g_dtor; } };
struct Static { static int ctor_order; int v; Static() : v(++ctor_order) {} };
int Static::ctor_order = 0;
static Static g_static_a, g_static_b;     // constructores globales: se ejecutan antes de main

static void test_classes() {
  SECTION("clases, herencia y RTTI");
  std::vector<std::unique_ptr<Shape>> shapes;
  shapes.push_back(std::make_unique<Rect>(2, 3));
  shapes.push_back(std::make_unique<Circle>(1));
  CHECK(Shape::count == 2);
  CHECK(shapes[0]->area() == 6.0);
  CHECK(std::string(shapes[0]->name()) == "rect" && std::string(shapes[1]->name()) == "shape");
  CHECK(dynamic_cast<Rect*>(shapes[0].get()) != nullptr);
  CHECK(dynamic_cast<Rect*>(shapes[1].get()) == nullptr);
  const Shape& second = *shapes[1];
  CHECK(typeid(second) == typeid(Circle));
  CHECK(std::string(typeid(int).name()).size() > 0);
  Counter a, b;
  a.add(1).add(2);
  CHECK(a.get_value() == 3 && static_cast<bool>(a) && !b);
  CHECK(a > b && a != b && (a + a).get_value() == 6);
  CHECK((Point{1, 2} == Point{1, 2}) && !(Point{1, 2} == Point{2, 1}));
  { Tracked t1; Tracked t2; }
  CHECK(g_dtor == 2);                        // destructores en orden de salida del ámbito
  CHECK(g_static_a.v == 1 && g_static_b.v == 2);
  auto [px, py] = Point{7, 8};               // enlace estructurado
  CHECK(px == 7 && py == 8);
}

// ───────────────────────── 4. Plantillas, constexpr, conceptos ─────────────────────────
template <typename T, typename... Rest> constexpr auto sum(T first, Rest... rest) { return (first + ... + rest); }   // fold (C++17)
template <typename T> constexpr T cube(T v) { return v * v * v; }
template <int N> struct Fact { static constexpr long long value = N * Fact<N - 1>::value; };
template <> struct Fact<0> { static constexpr long long value = 1; };
constexpr long long fib(int n) { return n < 2 ? n : fib(n - 1) + fib(n - 2); }
template <typename T> std::string describe(const T& v) {
  if constexpr (std::is_integral_v<T>) return "int:" + std::to_string(v);
  else if constexpr (std::is_floating_point_v<T>) return "float";
  else if constexpr (std::is_convertible_v<T, std::string_view>) return "str:" + std::string(std::string_view(v));
  else return "otro";
}
template <typename T> concept Numeric = std::integral<T> || std::floating_point<T>;
template <Numeric T> T twice(T v) { return v * 2; }
template <typename T> requires requires(T a) { a.size(); } int size_of(const T& c) { return (int)c.size(); }
template <typename T> struct Box { T v; Box(T x) : v(x) {} };
template <typename T> Box(T) -> Box<T>;     // guía de deducción
constexpr int constexpr_loop() { int s = 0; for (int i = 1; i <= 10; ++i) s += i; return s; }
constexpr std::array<int, 5> make_squares() { std::array<int, 5> a{}; for (int i = 0; i < 5; ++i) a[i] = i * i; return a; }
#if __cpp_consteval >= 201811L
consteval int compile_time_only(int x) { return x + 1; }
#endif
constinit int g_constinit = 5;
inline constexpr int kInlineVar = 99;
static_assert(Fact<10>::value == 3628800);
static_assert(fib(15) == 610);
static_assert(constexpr_loop() == 55);
static_assert(make_squares()[4] == 16);
static_assert(sum(1, 2, 3, 4) == 10);

static void test_templates() {
  SECTION("plantillas, constexpr y conceptos");
  CHECK(sum(1, 2, 3) == 6 && sum(1.5, 2.5) == 4.0 && cube(3) == 27);
  CHECK(Fact<5>::value == 120);
  CHECK(describe(5) == "int:5" && describe(2.5) == "float" && describe("hola") == "str:hola" && describe(Point{}) == "otro");
  CHECK(twice(21) == 42 && twice(1.5) == 3.0);
  CHECK(size_of(std::string("abc")) == 3 && size_of(std::vector<int>{1, 2}) == 2);
  Box b{3.5};
  CHECK((std::is_same_v<decltype(b), Box<double>>));
  constexpr auto sq = make_squares();
  CHECK(sq[3] == 9);
#if __cpp_consteval >= 201811L
  constexpr int ct = compile_time_only(4);
  CHECK(ct == 5);
#else
  SKIP("consteval");
#endif
  CHECK(g_constinit == 5 && kInlineVar == 99);
  auto generic = [](auto a, auto b) { return a + b; };       // lambda genérica
  CHECK(generic(1, 2) == 3 && generic(std::string("a"), std::string("b")) == "ab");
  auto templated = []<typename T>(T v) { return v * 2; };      // lambda con plantilla (C++20)
  CHECK(templated(4) == 8);
  int captured = 10;
  auto by_ref = [&captured] { captured += 5; };
  by_ref();
  CHECK(captured == 15);
  auto init_capture = [v = std::move(captured)] { return v; };
  CHECK(init_capture() == 15);
  constexpr auto lam = [](int x) { return x * x; };           // lambda constexpr
  static_assert(lam(6) == 36);
#if __cpp_if_consteval >= 202106L
  struct Dispatch { static constexpr int f() { if consteval { return 1; } else { return 2; } } };
  constexpr int ce = Dispatch::f();
  int rt = Dispatch::f();
  CHECK(ce == 1 && rt == 2);
#else
  SKIP("if consteval");
#endif
}

// ───────────────────────── 5. Biblioteca estándar ─────────────────────────
struct Employee { std::string name; int age; };
static void test_stl() {
  SECTION("contenedores y algoritmos");
  std::vector<int> v{5, 3, 8, 1, 9, 2};
  std::sort(v.begin(), v.end());
  CHECK(std::is_sorted(v.begin(), v.end()) && v.front() == 1 && v.back() == 9);
  CHECK(std::binary_search(v.begin(), v.end(), 8));
  CHECK(std::accumulate(v.begin(), v.end(), 0) == 28);
  CHECK(std::count_if(v.begin(), v.end(), [](int x) { return x % 2 == 0; }) == 2);
  auto it = std::find(v.begin(), v.end(), 8);
  CHECK(it != v.end() && std::distance(v.begin(), it) == 4);
  v.erase(std::remove_if(v.begin(), v.end(), [](int x) { return x > 5; }), v.end());   // borrar-quitar
  CHECK(v == (std::vector<int>{1, 2, 3, 5}));
  std::vector<int> sq(5);
  std::iota(sq.begin(), sq.end(), 1);
  std::transform(sq.begin(), sq.end(), sq.begin(), [](int x) { return x * x; });
  CHECK(sq == (std::vector<int>{1, 4, 9, 16, 25}));
  std::map<std::string, int> m{{"a", 1}, {"b", 2}};
  m["c"] = 3;
  CHECK(m.size() == 3 && m.at("b") == 2 && m.count("z") == 0);
  for (auto& [k, val] : m) val *= 10;
  CHECK(m["c"] == 30);
  std::unordered_map<int, std::string> um{{1, "uno"}, {2, "dos"}};
  CHECK(um[2] == "dos" && um.find(3) == um.end());
  std::set<int> s{3, 1, 4, 1, 5, 9, 2, 6};
  CHECK(s.size() == 7 && *s.begin() == 1 && *s.rbegin() == 9);
  std::array<int, 4> arr{4, 3, 2, 1};
  std::sort(arr.begin(), arr.end());
  CHECK(arr[0] == 1 && arr.size() == 4);
  std::vector<Employee> staff{{"Ana", 30}, {"Luis", 25}, {"Eva", 41}};
  std::sort(staff.begin(), staff.end(), [](const Employee& a, const Employee& b) { return a.age < b.age; });
  CHECK(staff[0].name == "Luis" && staff[2].name == "Eva");
  std::vector<int> big;
  for (int i = 0; i < 100000; ++i) big.push_back(i);             // crece memoria (memory.grow)
  CHECK(big.size() == 100000 && big[99999] == 99999);
  std::vector<std::vector<int>> grid(50, std::vector<int>(50, 7));
  CHECK(grid[49][49] == 7);
  auto minmax = std::minmax_element(big.begin(), big.end());
  CHECK(*minmax.first == 0 && *minmax.second == 99999);
  std::string text = "uno,dos,tres";
  std::istringstream in(text);
  std::string tok;
  std::vector<std::string> parts;
  while (std::getline(in, tok, ',')) parts.push_back(tok);
  CHECK(parts.size() == 3 && parts[2] == "tres");
  std::ostringstream out;
  out << 42 << ' ' << 3.5 << ' ' << std::hex << 255;
  CHECK(out.str() == "42 3.5 ff");
  CHECK(std::stoi("123") + std::stoi("-23") == 100 && std::stod("2.5") == 2.5);
}

static void test_strings() {
  SECTION("cadenas");
  std::string s = "Hola Mundo";
  CHECK(s.size() == 10 && s.substr(5) == "Mundo" && s.find("Mun") == 5 && s.find('z') == std::string::npos);
  std::transform(s.begin(), s.end(), s.begin(), [](unsigned char c) { return std::toupper(c); });
  CHECK(s == "HOLA MUNDO");
  s += "!";
  s.insert(0, ">> ");
  CHECK(s == ">> HOLA MUNDO!");
  CHECK(std::to_string(-12) == "-12");
  std::string_view sv = "  recortar  ";
  sv.remove_prefix(2);
  sv.remove_suffix(2);
  CHECK(sv == "recortar" && sv.size() == 8);
#if __cpp_lib_string_contains >= 202011L
  CHECK(std::string("abcdef").contains("cde") && std::string("abc").starts_with("ab") && std::string("abc").ends_with("bc"));
#else
  SKIP("string::contains");
#endif
  using namespace std::string_literals;
  using namespace std::string_view_literals;
  CHECK("x"s + "y" == "xy" && "abc"sv.size() == 3);
  std::string raw = R"(línea "cruda" \n sin escapes)";
  CHECK(raw.find("\\n") != std::string::npos);
  std::u8string u8 = u8"añb";
  CHECK(u8.size() == 4);                                     // ñ ocupa 2 bytes en UTF-8
  std::string big(1000, 'x');
  big.append(1000, 'y');
  CHECK(big.size() == 2000 && big[1500] == 'y');
}

static void test_vocabulary() {
  SECTION("optional, variant, tuple, any");
  std::optional<int> o;
  CHECK(!o.has_value() && o.value_or(7) == 7);
  o = 5;
  CHECK(*o == 5);
  std::variant<int, std::string, double> v = std::string("hola");
  CHECK(std::holds_alternative<std::string>(v) && std::get<std::string>(v) == "hola" && v.index() == 1);
  v = 2.5;
  auto vis = std::visit([](auto&& x) -> std::string {
    using T = std::decay_t<decltype(x)>;
    if constexpr (std::is_same_v<T, int>) return "int";
    else if constexpr (std::is_same_v<T, double>) return "double";
    else return "string";
  }, v);
  CHECK(vis == "double");
  auto t = std::make_tuple(1, std::string("dos"), 3.0);
  auto& [a, b, c] = t;
  CHECK(a == 1 && b == "dos" && c == 3.0 && std::get<1>(t) == "dos");
  auto [mn, mx] = std::minmax({4, 9});
  CHECK(mn == 4 && mx == 9);
  std::pair<int, int> p{1, 2};
  CHECK(std::get<0>(p) + p.second == 3);
  auto tie_a = 0, tie_b = 0;
  std::tie(tie_a, tie_b) = std::make_pair(10, 20);
  CHECK(tie_a == 10 && tie_b == 20);
  std::function<int(int)> fn = [](int x) { return x + 1; };
  CHECK(fn(1) == 2);
  std::function<int(int)> rec = [&rec](int n) { return n <= 1 ? 1 : n * rec(n - 1); };
  CHECK(rec(6) == 720);
  auto bound = std::bind(std::plus<>(), 10, std::placeholders::_1);
  CHECK(bound(5) == 15);
  auto sp = std::make_shared<int>(42);
  auto sp2 = sp;
  CHECK(sp.use_count() == 2 && *sp2 == 42);
  std::weak_ptr<int> wp = sp;
  sp.reset(); sp2.reset();
  CHECK(wp.expired());
  std::unique_ptr<int[]> arr(new int[4]{1, 2, 3, 4});
  CHECK(arr[3] == 4);
}

static void test_cpp20_23() {
  SECTION("C++20 / C++23");
#if __cpp_lib_ranges >= 201911L
  std::vector<int> nums{1, 2, 3, 4, 5, 6, 7, 8, 9, 10};
  auto evens_sq = nums | std::views::filter([](int x) { return x % 2 == 0; }) | std::views::transform([](int x) { return x * x; });
  int total = 0;
  for (int x : evens_sq) total += x;
  CHECK(total == 4 + 16 + 36 + 64 + 100);
  CHECK(std::ranges::distance(nums | std::views::take(3)) == 3);
  std::ranges::sort(nums, std::greater<>());
  CHECK(nums.front() == 10);
  CHECK(std::ranges::find(nums, 4) != nums.end());
  int acc = 0;
  for (int i : std::views::iota(1, 5)) acc += i;
  CHECK(acc == 10);
#else
  SKIP("ranges");
#endif
#if __cpp_lib_span >= 202002L
  int raw[] = {1, 2, 3, 4, 5};
  std::span<int> sp(raw);
  CHECK(sp.size() == 5 && sp.subspan(1, 2)[0] == 2 && sp.first(2).size() == 2);
#else
  SKIP("span");
#endif
#if __cpp_lib_bitops >= 201907L
  CHECK(std::popcount(0xF0Fu) == 8 && std::countl_zero(1u) == 31 && std::has_single_bit(64u) && std::bit_ceil(5u) == 8u);
  CHECK(std::rotl(0x80000001u, 1) == 3u);
#else
  SKIP("bitops");
#endif
#if __cpp_lib_bit_cast >= 201806L
  CHECK(std::bit_cast<uint32_t>(1.0f) == 0x3F800000u);
#else
  SKIP("bit_cast");
#endif
#if __cpp_lib_math_constants >= 201907L
  CHECK(std::fabs(std::numbers::pi - 3.14159265358979) < 1e-12);
#else
  SKIP("numbers");
#endif
#if __cpp_lib_source_location >= 201907L
  CHECK(std::source_location::current().line() > 0);
#else
  SKIP("source_location");
#endif
#if __cpp_lib_format >= 201907L
  CHECK(std::format("{} y {:>5}|{:03}|{:.2f}|{:x}", "a", "b", 7, 3.14159, 255) == "a y     b|007|3.14|ff");
#else
  SKIP("std::format");
#endif
#if __cpp_lib_expected >= 202211L
  auto parse = [](int x) -> std::expected<int, std::string> { if (x < 0) return std::unexpected("negativo"); return x * 2; };
  CHECK(parse(4).value() == 8 && !parse(-1).has_value() && parse(-1).error() == "negativo");
  CHECK(parse(3).and_then([&](int y) { return parse(y); }).value() == 12);
#else
  SKIP("std::expected");
#endif
#if __cpp_lib_to_underlying >= 202102L
  enum class Color : uint8_t { Red = 1, Green = 2 };
  CHECK(std::to_underlying(Color::Green) == 2);
#else
  SKIP("to_underlying");
#endif
#if __cpp_explicit_this_parameter >= 202110L
  struct Deduce { int v = 4; int get(this const Deduce& self) { return self.v; } };       // "deducing this" (C++23)
  CHECK(Deduce{}.get() == 4);
#else
  SKIP("deducing this");
#endif
#if __cpp_multidimensional_subscript >= 202110L
  struct Grid { int d[2][2] = {{1, 2}, {3, 4}}; int operator[](int r, int c) const { return d[r][c]; } };   // operator[] con varios índices
  CHECK(Grid{}[1, 0] == 3);
#else
  SKIP("operator[] multidimensional");
#endif
#if __cpp_lib_mdspan >= 202207L
  int data[6] = {1, 2, 3, 4, 5, 6};
  std::mdspan<int, std::extents<size_t, 2, 3>> md(data);
  CHECK(md[1, 2] == 6);
#else
  SKIP("mdspan");
#endif
#if __cpp_lib_ranges_zip >= 202110L
  std::vector<int> xs{1, 2, 3}, ys{10, 20, 30};
  int dot = 0;
  for (auto [x, y] : std::views::zip(xs, ys)) dot += x * y;
  CHECK(dot == 140);
#else
  SKIP("views::zip");
#endif
#if __cpp_lib_unreachable >= 202202L
  CHECK(true);   // std::unreachable existe (no se llama)
#else
  SKIP("unreachable");
#endif
  auto [q, r] = std::div(17, 5);
  CHECK(q == 3 && r == 2);
  [[maybe_unused]] int attr_ok = 0;
  if (int init = 3; init > 2) CHECK(true);          // if con inicializador (C++17)
  switch (int k = 2; k) { case 2: CHECK(true); [[fallthrough]]; case 3: break; default: CHECK(false); }
  std::vector<int> v2{3, 1, 2};
  for (std::size_t i = 0; auto x : v2) { (void)x; ++i; if (i == 3) CHECK(true); }       // range-for con inicializador (C++20)
  CHECK(0b1010'1010 == 170 && 1'000'000 == 1000000 && 0x1p3 == 8.0);   // literales binarios, separadores, hexadecimales de coma flotante
  CHECK((u8'a' == 97));
}

// ───────────────────────── 6. Entorno de ejecución (WASI) ─────────────────────────
static void test_runtime() {
  SECTION("entorno de ejecución");
  auto t0 = std::chrono::steady_clock::now();
  volatile double sink = 0;
  for (int i = 0; i < 200000; ++i) sink = sink + std::sin(i);
  auto t1 = std::chrono::steady_clock::now();
  CHECK(t1 >= t0);
  auto wall = std::chrono::system_clock::now().time_since_epoch();
  CHECK(std::chrono::duration_cast<std::chrono::seconds>(wall).count() > 1'600'000'000);     // reloj de pared real
  std::mt19937 rng(12345);
  CHECK(rng() == 3992670690u);                       // mt19937 es determinista
  std::random_device rd;
  (void)rd();                                        // usa random_get de WASI
  std::uniform_int_distribution<int> dist(1, 6);
  int in_range = 0;
  for (int i = 0; i < 100; ++i) { int d = dist(rng); in_range += d >= 1 && d <= 6; }
  CHECK(in_range == 100);
  void* p = std::malloc(1 << 20);
  CHECK(p != nullptr);
  std::memset(p, 0xAB, 1 << 20);
  CHECK(static_cast<unsigned char*>(p)[(1 << 20) - 1] == 0xAB);
  std::free(p);
  CHECK(std::getenv("HOME") == nullptr || true);
  char line[32] = {};
  CHECK(std::fgets(line, sizeof line, stdin) == nullptr);   // stdin vacío: EOF inmediato
  std::fprintf(stderr, "  (esto va a stderr)\n");
  std::cout << "  cout con flujos: " << 12 << " " << 4.5 << " " << std::boolalpha << true << '\n';
  std::cerr << "  (cerr)\n";
  CHECK(std::cout.good());
#if __cpp_lib_print >= 202207L
  std::println("  std::println: {} + {} = {}", 1, 2, 3);
#else
  SKIP("std::print/println");
#endif
}

int main() {
  std::printf("Prueba de C++ en VEMU: __cplusplus=%ld  clang %d.%d\n", (long)__cplusplus, __clang_major__, __clang_minor__);
  test_preprocessor();
  test_types();
  test_classes();
  test_templates();
  test_stl();
  test_strings();
  test_vocabulary();
  test_cpp20_23();
  test_runtime();
  std::printf("\nResultado: %d correctas, %d fallidas, %d omitidas\n", g_pass, g_fail, g_skip);
  return g_fail;
}
