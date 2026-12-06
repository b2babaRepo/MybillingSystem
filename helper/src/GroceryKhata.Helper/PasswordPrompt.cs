namespace GroceryKhata.Helper;

/// <summary>Asks for the portal password for this run only ("type it myself every time"). It is not kept.</summary>
internal sealed class PasswordPrompt : Form
{
    private readonly TextBox box = new() { UseSystemPasswordChar = true, Width = 260 };

    private PasswordPrompt(string company)
    {
        Text = "Portal password";
        FormBorderStyle = FormBorderStyle.FixedDialog;
        StartPosition = FormStartPosition.CenterParent;
        MinimizeBox = MaximizeBox = false;
        AutoSize = true;
        AutoSizeMode = AutoSizeMode.GrowAndShrink;
        Font = new Font("Segoe UI", 10f);
        var ok = new Button { Text = "OK", DialogResult = DialogResult.OK, AutoSize = true };
        var cancel = new Button { Text = "Cancel", DialogResult = DialogResult.Cancel, AutoSize = true };
        AcceptButton = ok;
        CancelButton = cancel;
        var panel = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, AutoSize = true, Padding = new Padding(12) };
        panel.Controls.Add(new Label { Text = $"{company} portal password (not kept):", AutoSize = true });
        panel.Controls.Add(box);
        var row = new FlowLayoutPanel { AutoSize = true };
        row.Controls.AddRange([ok, cancel]);
        panel.Controls.Add(row);
        Controls.Add(panel);
    }

    public static string? Ask(IWin32Window owner, string company)
    {
        using var prompt = new PasswordPrompt(company);
        return prompt.ShowDialog(owner) == DialogResult.OK && prompt.box.Text.Length > 0 ? prompt.box.Text : null;
    }
}
