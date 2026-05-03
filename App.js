import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";

import { api } from "./src/api";
import { CONTACT } from "./src/config";
import {
  fallbackBlogs,
  fallbackNews,
  importantLinks,
  services,
  whyChoose
} from "./src/content";
import { colors, font, shadow } from "./src/theme";

const logoImage = require("./assets/logo.png");
const profileImage = require("./assets/ashwani.jpg");

const DISCLAIMER_KEY = "ashwaniDisclaimerAccepted";
const ADMIN_TOKEN_KEY = "ashwaniAdminToken";

const tabs = [
  { id: "home", label: "Home", icon: "home-outline" },
  { id: "services", label: "Services", icon: "briefcase-outline" },
  { id: "news", label: "News", icon: "newspaper-outline" },
  { id: "blog", label: "Blog", icon: "reader-outline" },
  { id: "consult", label: "Consult", icon: "chatbubbles-outline" },
  { id: "admin", label: "Admin", icon: "lock-closed-outline" }
];

const emptyConsultation = {
  fullName: "",
  email: "",
  phone: "",
  service: "Civil Law",
  mode: "Online",
  message: ""
};

export default function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [news, setNews] = useState(fallbackNews);
  const [blogs, setBlogs] = useState(fallbackBlogs);
  const [newsLoading, setNewsLoading] = useState(true);
  const [blogLoading, setBlogLoading] = useState(true);
  const [consultation, setConsultation] = useState(emptyConsultation);
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [adminStatus, setAdminStatus] = useState({ hasAdmin: true });
  const [adminToken, setAdminToken] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [dashboard, setDashboard] = useState(null);
  const [blogForm, setBlogForm] = useState({
    title: "",
    category: "Practice Note",
    content: ""
  });
  const [busy, setBusy] = useState("");

  useEffect(() => {
    hydrateApp();
  }, []);

  async function hydrateApp() {
    const [accepted, savedToken] = await Promise.all([
      AsyncStorage.getItem(DISCLAIMER_KEY),
      AsyncStorage.getItem(ADMIN_TOKEN_KEY)
    ]);

    setShowDisclaimer(accepted !== "yes");

    if (savedToken) {
      setAdminToken(savedToken);
      loadDashboard(savedToken);
    }

    loadNews();
    loadBlog();
    loadAdminStatus();
  }

  async function acceptDisclaimer() {
    await AsyncStorage.setItem(DISCLAIMER_KEY, "yes");
    setShowDisclaimer(false);
  }

  async function loadNews() {
    setNewsLoading(true);

    try {
      const payload = await api.getNews();
      const items = Array.isArray(payload.news) && payload.news.length ? payload.news : fallbackNews;
      setNews(items);
    } catch (error) {
      setNews(fallbackNews);
    } finally {
      setNewsLoading(false);
    }
  }

  async function loadBlog() {
    setBlogLoading(true);

    try {
      const payload = await api.getBlogs();
      const items =
        Array.isArray(payload.blogs) && payload.blogs.length ? payload.blogs : fallbackBlogs;
      setBlogs(items);
    } catch (error) {
      setBlogs(fallbackBlogs);
    } finally {
      setBlogLoading(false);
    }
  }

  async function loadAdminStatus() {
    try {
      const payload = await api.adminStatus();
      setAdminStatus({ hasAdmin: Boolean(payload.hasAdmin) });
    } catch (error) {
      setAdminStatus({ hasAdmin: true });
    }
  }

  async function loadDashboard(token = adminToken) {
    if (!token) return;

    try {
      const payload = await api.dashboard(token);
      setDashboard(payload);
    } catch (error) {
      await AsyncStorage.removeItem(ADMIN_TOKEN_KEY);
      setAdminToken("");
      setDashboard(null);
    }
  }

  async function handleAdminAuth() {
    if (!adminEmail || !adminPassword) {
      Alert.alert("Admin", "Email aur password dono required hain.");
      return;
    }

    setBusy("admin");

    try {
      const payload = adminStatus.hasAdmin
        ? await api.loginAdmin({ email: adminEmail, password: adminPassword })
        : await api.setupAdmin({ email: adminEmail, password: adminPassword });

      await AsyncStorage.setItem(ADMIN_TOKEN_KEY, payload.token);
      setAdminToken(payload.token);
      setAdminPassword("");
      loadDashboard(payload.token);
      Alert.alert("Admin", payload.message || "Admin session ready.");
    } catch (error) {
      Alert.alert("Admin", error.message);
    } finally {
      setBusy("");
    }
  }

  async function logoutAdmin() {
    await AsyncStorage.removeItem(ADMIN_TOKEN_KEY);
    setAdminToken("");
    setDashboard(null);
  }

  async function addBlog() {
    if (!adminToken) {
      Alert.alert("Blog", "Please login as admin first.");
      setActiveTab("admin");
      return;
    }

    if (!blogForm.title.trim() || !blogForm.content.trim()) {
      Alert.alert("Blog", "Title aur content required hain.");
      return;
    }

    setBusy("blog");

    try {
      await api.addBlog(blogForm, adminToken);
      setBlogForm({ title: "", category: "Practice Note", content: "" });
      await loadBlog();
      await loadDashboard();
      Alert.alert("Blog", "Blog published successfully.");
    } catch (error) {
      Alert.alert("Blog", error.message);
    } finally {
      setBusy("");
    }
  }

  async function submitConsultation() {
    const hasMissing = Object.values(consultation).some((value) => !String(value).trim());

    if (hasMissing) {
      Alert.alert("Consultation", "Please fill all consultation fields.");
      return;
    }

    setBusy("consult");

    try {
      await api.createConsultation(consultation);
      Alert.alert("Consultation", "Request submitted. Our office will contact you.");
      setConsultation(emptyConsultation);
    } catch (error) {
      Alert.alert("Consultation", "Server unavailable. WhatsApp par request open kar raha hoon.");
      openWhatsApp(consultation);
    } finally {
      setBusy("");
    }
  }

  async function subscribeNewsletter() {
    if (!newsletterEmail.trim()) {
      Alert.alert("Newsletter", "Please enter your email.");
      return;
    }

    setBusy("newsletter");

    try {
      await api.subscribeNewsletter({ email: newsletterEmail.trim() });
      setNewsletterEmail("");
      Alert.alert("Newsletter", "Subscription saved.");
    } catch (error) {
      Alert.alert("Newsletter", error.message);
    } finally {
      setBusy("");
    }
  }

  function openWhatsApp(payload = null) {
    const message = payload
      ? `Hello, I want a legal consultation.
Name: ${payload.fullName}
Phone: ${payload.phone}
Service: ${payload.service}
Mode: ${payload.mode}
Message: ${payload.message}`
      : "Hello, I want to book an appointment with Ashwani Tripathi & Associates.";

    Linking.openURL(
      `https://wa.me/${CONTACT.whatsappPhone}?text=${encodeURIComponent(message)}`
    );
  }

  function openLink(url) {
    Linking.openURL(url);
  }

  function renderScreen() {
    if (activeTab === "services") {
      return <ServicesScreen />;
    }

    if (activeTab === "news") {
      return <NewsScreen news={news} loading={newsLoading} onRefresh={loadNews} />;
    }

    if (activeTab === "blog") {
      return (
        <BlogScreen
          blogs={blogs}
          loading={blogLoading}
          blogForm={blogForm}
          setBlogForm={setBlogForm}
          onAddBlog={addBlog}
          busy={busy === "blog"}
          isAdmin={Boolean(adminToken)}
        />
      );
    }

    if (activeTab === "consult") {
      return (
        <ConsultScreen
          consultation={consultation}
          setConsultation={setConsultation}
          onSubmit={submitConsultation}
          busy={busy === "consult"}
          onWhatsApp={() => openWhatsApp()}
        />
      );
    }

    if (activeTab === "admin") {
      return (
        <AdminScreen
          adminStatus={adminStatus}
          adminToken={adminToken}
          adminEmail={adminEmail}
          adminPassword={adminPassword}
          setAdminEmail={setAdminEmail}
          setAdminPassword={setAdminPassword}
          onLogin={handleAdminAuth}
          onLogout={logoutAdmin}
          dashboard={dashboard}
          busy={busy === "admin"}
          onRefresh={() => loadDashboard()}
        />
      );
    }

    return (
      <HomeScreen
        onBook={() => setActiveTab("consult")}
        onWhatsApp={() => openWhatsApp()}
        newsletterEmail={newsletterEmail}
        setNewsletterEmail={setNewsletterEmail}
        onSubscribe={subscribeNewsletter}
        busy={busy === "newsletter"}
        onOpenLink={openLink}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <DisclaimerModal visible={showDisclaimer} onAccept={acceptDisclaimer} />

      <View style={styles.appShell}>
        <Header activeTab={activeTab} onChangeTab={setActiveTab} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.flex}
        >
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {renderScreen()}
          </ScrollView>
        </KeyboardAvoidingView>
        <BottomNav activeTab={activeTab} onChangeTab={setActiveTab} />
        <Pressable style={styles.floatingWhatsapp} onPress={() => openWhatsApp()}>
          <Ionicons name="logo-whatsapp" size={24} color={colors.ink} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function Header({ activeTab, onChangeTab }) {
  return (
    <LinearGradient colors={["#15110b", "#080807"]} style={styles.header}>
      <View style={styles.topLine}>
        <Text style={styles.topText}>{CONTACT.phone}</Text>
        <Text style={styles.topText}>{CONTACT.email}</Text>
      </View>

      <View style={styles.brandRow}>
        <Image source={logoImage} style={styles.headerLogo} resizeMode="contain" />
        <View style={styles.brandCopy}>
          <Text style={styles.brandName}>Ashwani Tripathi & Associates</Text>
          <Text style={styles.brandMeta}>High Court of Judicature at Allahabad</Text>
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabStrip}
      >
        {tabs.map((tab) => (
          <Pressable
            key={tab.id}
            style={[styles.headerTab, activeTab === tab.id && styles.headerTabActive]}
            onPress={() => onChangeTab(tab.id)}
          >
            <Ionicons
              name={tab.icon}
              size={15}
              color={activeTab === tab.id ? colors.ink : colors.goldLight}
            />
            <Text style={[styles.headerTabText, activeTab === tab.id && styles.headerTabTextActive]}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </LinearGradient>
  );
}

function HomeScreen({
  onBook,
  onWhatsApp,
  newsletterEmail,
  setNewsletterEmail,
  onSubscribe,
  busy,
  onOpenLink
}) {
  return (
    <View>
      <LinearGradient colors={["#1a150d", "#0a0a0a"]} style={styles.hero}>
        <View style={styles.heroGlow} />
        <View style={styles.heroProfileWrap}>
          <Image source={profileImage} style={styles.profileImage} resizeMode="cover" />
          <Image source={logoImage} style={styles.heroSeal} resizeMode="contain" />
        </View>

        <Text style={styles.kicker}>Practice Signature</Text>
        <Text style={styles.heroTitle}>Ashwani Tripathi & Associates</Text>
        <Text style={styles.heroSubTitle}>
          Trusted Legal Expertise | Dedicated Representation
        </Text>
        <Text style={styles.heroText}>
          Focused advocacy rooted in discipline, discretion and courtroom readiness for clients
          who value clarity, strategy and timely counsel.
        </Text>

        <View style={styles.heroActions}>
          <PrimaryButton label="WhatsApp Appointment" icon="logo-whatsapp" onPress={onWhatsApp} />
          <GhostButton label="Online Consultancy" icon="chatbox-ellipses-outline" onPress={onBook} />
        </View>
      </LinearGradient>

      <Section title="About" eyebrow="B.Tech | LL.B">
        <Text style={styles.bodyText}>
          Ashwani Tripathi & Associates combines analytical rigor with practical legal insight.
          The practice is shaped around preparation, integrity and client communication from
          first consultation to final representation.
        </Text>
        <Text style={styles.bodyText}>
          With a foundation in technology and law, the office brings precision to civil,
          criminal and corporate matters while keeping clients informed at every meaningful step.
        </Text>
      </Section>

      <Section title="Why Choose Us" eyebrow="Counsel With Clarity">
        <View style={styles.grid}>
          {whyChoose.map((item) => (
            <FeatureCard key={item.title} item={item} />
          ))}
        </View>
      </Section>

      <Section title="Important Links" eyebrow="Legal Resources">
        <View style={styles.linkGrid}>
          {importantLinks.map((link) => (
            <Pressable key={link.title} style={styles.importantLink} onPress={() => onOpenLink(link.url)}>
              <Ionicons name="open-outline" size={18} color={colors.goldLight} />
              <Text style={styles.importantLinkText}>{link.title}</Text>
            </Pressable>
          ))}
        </View>
      </Section>

      <Section title="Newsletter" eyebrow="Practice Updates">
        <Text style={styles.bodyText}>
          Receive curated legal updates, practice notes and important announcements.
        </Text>
        <View style={styles.inlineForm}>
          <TextInput
            style={[styles.input, styles.inlineInput]}
            placeholder="Email address"
            placeholderTextColor={colors.mutedDark}
            value={newsletterEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={setNewsletterEmail}
          />
          <PrimaryButton
            label={busy ? "Saving" : "Subscribe"}
            icon="mail-outline"
            onPress={onSubscribe}
            compact
          />
        </View>
      </Section>

      <Section title="Contact" eyebrow="Allahabad | Prayagraj">
        <ContactLine icon="business-outline" text={CONTACT.chamber} />
        <ContactLine icon="location-outline" text={CONTACT.office} />
        <ContactLine icon="call-outline" text={CONTACT.phone} />
        <ContactLine icon="mail-outline" text={CONTACT.email} />
      </Section>
    </View>
  );
}

function ServicesScreen() {
  return (
    <View>
      <ScreenIntro
        eyebrow="Practice Areas"
        title="Civil, Criminal and Corporate Representation"
        text="Structured consultation, clear documentation review and strategy-led legal representation."
      />
      {services.map((service) => (
        <ServiceCard key={service.title} service={service} />
      ))}
      <Section title="Working Method" eyebrow="From Query To Strategy">
        <Step number="01" title="Initial Review" text="Facts, papers and urgency are reviewed first." />
        <Step number="02" title="Legal Position" text="Forum, remedies, limitation and risks are identified." />
        <Step number="03" title="Action Plan" text="Notices, filings, hearing preparation or settlement strategy follow." />
      </Section>
    </View>
  );
}

function NewsScreen({ news, loading, onRefresh }) {
  return (
    <View>
      <ScreenIntro
        eyebrow="AI Auto Legal News"
        title="Curated Legal News Desk"
        text="Live API content appears here. If the server or feed fails, verified fallback briefs keep the section useful."
      />
      <PrimaryButton label="Refresh News" icon="refresh-outline" onPress={onRefresh} />

      {loading ? <Loader label="Loading legal news" /> : null}

      {news.map((item, index) => (
        <NewsCard key={item.id || item._id || item.title || index} item={item} />
      ))}
    </View>
  );
}

function BlogScreen({ blogs, loading, blogForm, setBlogForm, onAddBlog, busy, isAdmin }) {
  return (
    <View>
      <ScreenIntro
        eyebrow="Legal Blog"
        title="Practice Notes and Client Guides"
        text="Read recent posts. Admin login unlocks publishing directly from the app."
      />

      <Section title="Publish Blog" eyebrow={isAdmin ? "Admin Access Active" : "Admin Login Required"}>
        <TextInput
          style={styles.input}
          placeholder="Blog title"
          placeholderTextColor={colors.mutedDark}
          value={blogForm.title}
          onChangeText={(value) => setBlogForm((current) => ({ ...current, title: value }))}
        />
        <TextInput
          style={styles.input}
          placeholder="Category"
          placeholderTextColor={colors.mutedDark}
          value={blogForm.category}
          onChangeText={(value) => setBlogForm((current) => ({ ...current, category: value }))}
        />
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Blog content"
          placeholderTextColor={colors.mutedDark}
          value={blogForm.content}
          multiline
          textAlignVertical="top"
          onChangeText={(value) => setBlogForm((current) => ({ ...current, content: value }))}
        />
        <PrimaryButton
          label={busy ? "Publishing" : "Publish Blog"}
          icon="cloud-upload-outline"
          onPress={onAddBlog}
        />
      </Section>

      {loading ? <Loader label="Loading blogs" /> : null}

      {blogs.map((blog, index) => (
        <BlogCard key={blog._id || blog.id || blog.title || index} blog={blog} />
      ))}
    </View>
  );
}

function ConsultScreen({ consultation, setConsultation, onSubmit, busy, onWhatsApp }) {
  return (
    <View>
      <ScreenIntro
        eyebrow="Online Consultancy"
        title="Request A Legal Consultation"
        text="The office can confirm timing, documents required and consultation process after receiving your request."
      />

      <Section title="Consultation Form" eyebrow="Confidential Intake">
        <TextInput
          style={styles.input}
          placeholder="Full name"
          placeholderTextColor={colors.mutedDark}
          value={consultation.fullName}
          onChangeText={(value) => setConsultation((current) => ({ ...current, fullName: value }))}
        />
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={colors.mutedDark}
          value={consultation.email}
          keyboardType="email-address"
          autoCapitalize="none"
          onChangeText={(value) => setConsultation((current) => ({ ...current, email: value }))}
        />
        <TextInput
          style={styles.input}
          placeholder="Phone"
          placeholderTextColor={colors.mutedDark}
          value={consultation.phone}
          keyboardType="phone-pad"
          onChangeText={(value) => setConsultation((current) => ({ ...current, phone: value }))}
        />
        <Segmented
          label="Service"
          options={["Civil Law", "Criminal Law", "Corporate Law"]}
          value={consultation.service}
          onChange={(value) => setConsultation((current) => ({ ...current, service: value }))}
        />
        <Segmented
          label="Mode"
          options={["Online", "Chamber Visit"]}
          value={consultation.mode}
          onChange={(value) => setConsultation((current) => ({ ...current, mode: value }))}
        />
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Briefly describe your matter"
          placeholderTextColor={colors.mutedDark}
          value={consultation.message}
          multiline
          textAlignVertical="top"
          onChangeText={(value) => setConsultation((current) => ({ ...current, message: value }))}
        />
        <PrimaryButton
          label={busy ? "Submitting" : "Submit Request"}
          icon="send-outline"
          onPress={onSubmit}
        />
        <GhostButton label="Continue On WhatsApp" icon="logo-whatsapp" onPress={onWhatsApp} />
      </Section>
    </View>
  );
}

function AdminScreen({
  adminStatus,
  adminToken,
  adminEmail,
  adminPassword,
  setAdminEmail,
  setAdminPassword,
  onLogin,
  onLogout,
  dashboard,
  busy,
  onRefresh
}) {
  return (
    <View>
      <ScreenIntro
        eyebrow="Admin Dashboard"
        title={adminToken ? "Dashboard Active" : adminStatus.hasAdmin ? "Admin Login" : "Create Admin"}
        text="Manage blog publishing, consultation requests and newsletter growth from the app."
      />

      {!adminToken ? (
        <Section title={adminStatus.hasAdmin ? "Login" : "First Admin Setup"} eyebrow="Secure Access">
          <TextInput
            style={styles.input}
            placeholder="Admin email"
            placeholderTextColor={colors.mutedDark}
            value={adminEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            onChangeText={setAdminEmail}
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor={colors.mutedDark}
            value={adminPassword}
            secureTextEntry
            onChangeText={setAdminPassword}
          />
          <PrimaryButton
            label={busy ? "Please wait" : adminStatus.hasAdmin ? "Login" : "Create Admin"}
            icon="lock-open-outline"
            onPress={onLogin}
          />
        </Section>
      ) : (
        <Section title="Dashboard" eyebrow="Live Backend">
          <View style={styles.statGrid}>
            <StatCard label="Blogs" value={dashboard?.stats?.blogCount ?? 0} />
            <StatCard label="Consultations" value={dashboard?.stats?.consultationCount ?? 0} />
            <StatCard label="Newsletter" value={dashboard?.stats?.newsletterCount ?? 0} />
          </View>

          <View style={styles.actionRow}>
            <GhostButton label="Refresh" icon="refresh-outline" onPress={onRefresh} compact />
            <GhostButton label="Logout" icon="log-out-outline" onPress={onLogout} compact />
          </View>

          <Text style={styles.cardTitle}>Recent Consultations</Text>
          {(dashboard?.recentConsultations || []).length ? (
            dashboard.recentConsultations.map((item) => (
              <View key={item._id} style={styles.miniRecord}>
                <Text style={styles.miniRecordTitle}>{item.fullName}</Text>
                <Text style={styles.miniRecordText}>
                  {item.service} | {item.mode} | {item.phone}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.bodyText}>No consultation requests yet.</Text>
          )}
        </Section>
      )}
    </View>
  );
}

function DisclaimerModal({ visible, onAccept }) {
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Image source={logoImage} style={styles.modalLogo} resizeMode="contain" />
          <Text style={styles.modalTitle}>Legal Disclaimer</Text>
          <Text style={styles.modalText}>
            As per Bar Council of India rules, this website is only for informational purposes.
            The content in this app does not constitute advertising, solicitation or legal advice.
            Accessing this app does not create an advocate-client relationship.
          </Text>
          <PrimaryButton label="I Understand" icon="checkmark-outline" onPress={onAccept} />
        </View>
      </View>
    </Modal>
  );
}

function BottomNav({ activeTab, onChangeTab }) {
  return (
    <View style={styles.bottomNav}>
      {tabs.slice(0, 5).map((tab) => (
        <Pressable key={tab.id} style={styles.bottomItem} onPress={() => onChangeTab(tab.id)}>
          <Ionicons
            name={tab.icon}
            size={21}
            color={activeTab === tab.id ? colors.goldLight : colors.mutedDark}
          />
          <Text style={[styles.bottomText, activeTab === tab.id && styles.bottomTextActive]}>
            {tab.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Section({ title, eyebrow, children }) {
  return (
    <View style={styles.section}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ScreenIntro({ eyebrow, title, text }) {
  return (
    <View style={styles.screenIntro}>
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.screenTitle}>{title}</Text>
      <Text style={styles.bodyText}>{text}</Text>
    </View>
  );
}

function PrimaryButton({ label, icon, onPress, compact = false }) {
  return (
    <Pressable style={[styles.primaryButton, compact && styles.compactButton]} onPress={onPress}>
      <Ionicons name={icon} size={18} color={colors.ink} />
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

function GhostButton({ label, icon, onPress, compact = false }) {
  return (
    <Pressable style={[styles.ghostButton, compact && styles.compactButton]} onPress={onPress}>
      <Ionicons name={icon} size={18} color={colors.goldLight} />
      <Text style={styles.ghostButtonText}>{label}</Text>
    </Pressable>
  );
}

function FeatureCard({ item }) {
  return (
    <View style={styles.featureCard}>
      <View style={styles.goldIcon}>
        <MaterialCommunityIcons name={item.icon} size={23} color={colors.ink} />
      </View>
      <Text style={styles.cardTitle}>{item.title}</Text>
      <Text style={styles.cardText}>{item.text}</Text>
    </View>
  );
}

function ServiceCard({ service }) {
  return (
    <View style={styles.serviceCard}>
      <ImageBackground source={{ uri: service.image }} style={styles.serviceImage} imageStyle={styles.serviceImageStyle}>
        <LinearGradient colors={["transparent", "rgba(7, 7, 6, 0.92)"]} style={styles.serviceShade} />
      </ImageBackground>
      <View style={styles.serviceBody}>
        <View style={styles.goldIcon}>
          <MaterialCommunityIcons name={service.icon} size={24} color={colors.ink} />
        </View>
        <Text style={styles.cardTitle}>{service.title}</Text>
        <Text style={styles.cardText}>{service.summary}</Text>
      </View>
    </View>
  );
}

function NewsCard({ item }) {
  const imageSource = item.image ? { uri: item.image } : logoImage;

  return (
    <View style={styles.newsCard}>
      <Image source={imageSource} style={styles.newsImage} resizeMode="cover" />
      <View style={styles.newsBody}>
        <Text style={styles.newsCategory}>{item.category || item.source || "Legal Update"}</Text>
        <Text style={styles.cardTitle}>{item.title}</Text>
        <Text style={styles.cardText}>{item.excerpt || item.content || item.summary}</Text>
        {item.insight ? <Text style={styles.insight}>{item.insight}</Text> : null}
      </View>
    </View>
  );
}

function BlogCard({ blog }) {
  return (
    <View style={styles.blogCard}>
      <Text style={styles.newsCategory}>{blog.category || "Practice Note"}</Text>
      <Text style={styles.cardTitle}>{blog.title}</Text>
      <Text style={styles.cardText}>{blog.content}</Text>
      <Text style={styles.authorText}>{blog.author || "Ashwani Tripathi & Associates"}</Text>
    </View>
  );
}

function ContactLine({ icon, text }) {
  return (
    <View style={styles.contactLine}>
      <Ionicons name={icon} size={18} color={colors.goldLight} />
      <Text style={styles.contactText}>{text}</Text>
    </View>
  );
}

function Loader({ label }) {
  return (
    <View style={styles.loader}>
      <ActivityIndicator color={colors.goldLight} />
      <Text style={styles.loaderText}>{label}</Text>
    </View>
  );
}

function Segmented({ label, options, value, onChange }) {
  return (
    <View style={styles.segmentWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.segmentRow}>
        {options.map((option) => (
          <Pressable
            key={option}
            style={[styles.segment, option === value && styles.segmentActive]}
            onPress={() => onChange(option)}
          >
            <Text style={[styles.segmentText, option === value && styles.segmentTextActive]}>
              {option}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Step({ number, title, text }) {
  return (
    <View style={styles.step}>
      <Text style={styles.stepNumber}>{number}</Text>
      <View style={styles.flex}>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardText}>{text}</Text>
      </View>
    </View>
  );
}

function StatCard({ label, value }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.black
  },
  appShell: {
    flex: 1,
    backgroundColor: colors.black
  },
  flex: {
    flex: 1
  },
  scroll: {
    flex: 1
  },
  scrollContent: {
    paddingBottom: 112
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border
  },
  topLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 10
  },
  topText: {
    color: colors.muted,
    fontSize: 11,
    fontFamily: font,
    flexShrink: 1
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  headerLogo: {
    width: 50,
    height: 50,
    borderRadius: 25
  },
  brandCopy: {
    flex: 1
  },
  brandName: {
    color: colors.ivory,
    fontSize: 18,
    lineHeight: 23,
    fontWeight: "700",
    fontFamily: font
  },
  brandMeta: {
    color: colors.goldLight,
    fontSize: 12,
    marginTop: 3,
    fontFamily: font
  },
  tabStrip: {
    gap: 8,
    paddingTop: 12
  },
  headerTab: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border
  },
  headerTabActive: {
    backgroundColor: colors.goldLight,
    borderColor: colors.goldLight
  },
  headerTabText: {
    color: colors.goldLight,
    fontSize: 12,
    fontWeight: "700",
    fontFamily: font
  },
  headerTabTextActive: {
    color: colors.ink
  },
  hero: {
    minHeight: 620,
    padding: 22,
    justifyContent: "flex-end",
    overflow: "hidden"
  },
  heroGlow: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(196, 155, 99, 0.16)",
    top: 54,
    right: -86
  },
  heroProfileWrap: {
    alignItems: "center",
    marginBottom: 24
  },
  profileImage: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 2,
    borderColor: colors.goldLight
  },
  heroSeal: {
    width: 78,
    height: 78,
    borderRadius: 39,
    marginTop: -24,
    backgroundColor: "rgba(10, 10, 10, 0.82)"
  },
  kicker: {
    color: colors.goldLight,
    textTransform: "uppercase",
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0,
    marginBottom: 10,
    fontFamily: font
  },
  heroTitle: {
    color: colors.ivory,
    fontSize: 39,
    lineHeight: 44,
    fontWeight: "800",
    fontFamily: font
  },
  heroSubTitle: {
    color: colors.goldLight,
    fontSize: 17,
    lineHeight: 24,
    marginTop: 14,
    fontWeight: "700",
    fontFamily: font
  },
  heroText: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 24,
    marginTop: 16,
    fontFamily: font
  },
  heroActions: {
    gap: 12,
    marginTop: 24
  },
  section: {
    paddingHorizontal: 18,
    paddingVertical: 24,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.06)"
  },
  screenIntro: {
    paddingHorizontal: 18,
    paddingTop: 26,
    paddingBottom: 18
  },
  eyebrow: {
    color: colors.goldLight,
    textTransform: "uppercase",
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 8,
    fontFamily: font
  },
  sectionTitle: {
    color: colors.ivory,
    fontSize: 27,
    lineHeight: 33,
    fontWeight: "800",
    marginBottom: 14,
    fontFamily: font
  },
  screenTitle: {
    color: colors.ivory,
    fontSize: 33,
    lineHeight: 39,
    fontWeight: "800",
    marginBottom: 12,
    fontFamily: font
  },
  bodyText: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 12,
    fontFamily: font
  },
  grid: {
    gap: 14
  },
  featureCard: {
    minHeight: 168,
    padding: 18,
    borderRadius: 8,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow
  },
  goldIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.goldLight,
    marginBottom: 14
  },
  cardTitle: {
    color: colors.ivory,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "800",
    marginBottom: 8,
    fontFamily: font
  },
  cardText: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 22,
    fontFamily: font
  },
  linkGrid: {
    gap: 10
  },
  importantLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 15,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panelSoft
  },
  importantLinkText: {
    color: colors.ivory,
    fontSize: 15,
    fontWeight: "700",
    fontFamily: font
  },
  inlineForm: {
    gap: 12
  },
  inlineInput: {
    marginBottom: 0
  },
  contactLine: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 9
  },
  contactText: {
    flex: 1,
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: font
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 8,
    backgroundColor: colors.goldLight,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
    paddingHorizontal: 18
  },
  ghostButton: {
    minHeight: 54,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 9,
    paddingHorizontal: 18,
    backgroundColor: "rgba(255, 255, 255, 0.03)"
  },
  compactButton: {
    minHeight: 46
  },
  primaryButtonText: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "900",
    fontFamily: font
  },
  ghostButtonText: {
    color: colors.goldLight,
    fontSize: 15,
    fontWeight: "900",
    fontFamily: font
  },
  serviceCard: {
    marginHorizontal: 18,
    marginBottom: 16,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 352,
    ...shadow
  },
  serviceImage: {
    height: 170,
    justifyContent: "flex-end"
  },
  serviceImageStyle: {
    opacity: 0.88
  },
  serviceShade: {
    flex: 1
  },
  serviceBody: {
    padding: 18
  },
  newsCard: {
    marginHorizontal: 18,
    marginBottom: 16,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border
  },
  newsImage: {
    width: "100%",
    height: 170,
    backgroundColor: colors.panelSoft
  },
  newsBody: {
    padding: 18
  },
  newsCategory: {
    color: colors.goldLight,
    textTransform: "uppercase",
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 8,
    fontFamily: font
  },
  insight: {
    color: colors.goldLight,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
    fontWeight: "700",
    fontFamily: font
  },
  blogCard: {
    marginHorizontal: 18,
    marginBottom: 14,
    padding: 18,
    borderRadius: 8,
    backgroundColor: colors.panel,
    borderWidth: 1,
    borderColor: colors.border
  },
  authorText: {
    color: colors.mutedDark,
    fontSize: 12,
    marginTop: 12,
    fontFamily: font
  },
  input: {
    minHeight: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    color: colors.ivory,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    fontSize: 15,
    fontFamily: font
  },
  textArea: {
    minHeight: 130
  },
  segmentWrap: {
    marginBottom: 12
  },
  fieldLabel: {
    color: colors.goldLight,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 8,
    fontFamily: font
  },
  segmentRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  segment: {
    minHeight: 42,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panelSoft
  },
  segmentActive: {
    backgroundColor: colors.goldLight,
    borderColor: colors.goldLight
  },
  segmentText: {
    color: colors.goldLight,
    fontSize: 13,
    fontWeight: "800",
    fontFamily: font
  },
  segmentTextActive: {
    color: colors.ink
  },
  step: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.07)"
  },
  stepNumber: {
    color: colors.goldLight,
    fontSize: 22,
    fontWeight: "900",
    fontFamily: font
  },
  statGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16
  },
  statCard: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    backgroundColor: colors.panelSoft,
    borderWidth: 1,
    borderColor: colors.border
  },
  statValue: {
    color: colors.goldLight,
    fontSize: 26,
    fontWeight: "900",
    fontFamily: font
  },
  statLabel: {
    color: colors.muted,
    fontSize: 12,
    fontFamily: font
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16
  },
  miniRecord: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.07)"
  },
  miniRecordTitle: {
    color: colors.ivory,
    fontSize: 15,
    fontWeight: "800",
    fontFamily: font
  },
  miniRecordText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
    fontFamily: font
  },
  loader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 16
  },
  loaderText: {
    color: colors.goldLight,
    fontSize: 14,
    fontFamily: font
  },
  bottomNav: {
    position: "absolute",
    left: 10,
    right: 10,
    bottom: 12,
    minHeight: 68,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "rgba(12, 11, 9, 0.96)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    ...shadow
  },
  bottomItem: {
    flex: 1,
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    gap: 4
  },
  bottomText: {
    color: colors.mutedDark,
    fontSize: 10,
    fontWeight: "800",
    fontFamily: font
  },
  bottomTextActive: {
    color: colors.goldLight
  },
  floatingWhatsapp: {
    position: "absolute",
    right: 18,
    bottom: 92,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.goldLight,
    ...shadow
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.82)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  modalCard: {
    width: "100%",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.panel,
    padding: 22,
    alignItems: "center",
    ...shadow
  },
  modalLogo: {
    width: 86,
    height: 86,
    marginBottom: 12
  },
  modalTitle: {
    color: colors.ivory,
    fontSize: 25,
    fontWeight: "900",
    marginBottom: 12,
    fontFamily: font
  },
  modalText: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    marginBottom: 20,
    fontFamily: font
  }
});
